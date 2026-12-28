/* FSU Re-Exam Luogu-Style OJ Frontend Application */
(() => {
  'use strict';

  const state = {
    bootstrap: null,
    problems: [],
    problemCache: new Map(),
    filters: {
      listId: 'all',
      difficulty: 'all',
      tag: 'all',
      status: 'all',
      q: ''
    },
    showTagsInList: false,
    preferredLang: localStorage.getItem('fsu_oj_lang') || 'cpp17',
    enableO2: localStorage.getItem('fsu_oj_o2') !== 'false',
    editorTheme: localStorage.getItem('fsu_oj_theme') || 'dark',
    splitMode: localStorage.getItem('fsu_oj_split') === 'true',
    activeMockSession: JSON.parse(localStorage.getItem('fsu_oj_active_mock') || 'null'),
    mockTimerHandle: null,
    currentProblem: null,
    pendingCodeRestore: null
  };

  const viewRoot = document.getElementById('view-root');
  const toastContainer = document.getElementById('toast-container');

  // ==================== Utilities ====================
  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, type = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `请求失败 (${res.status})`);
    return data;
  }

  async function copyText(text, label = '已复制到剪贴板') {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label, 'ok');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(label, 'ok');
    }
  }

  function diffClass(diff) {
    if (diff === '入门') return 'diff-red';
    if (diff === '普及−' || diff === '普及-') return 'diff-orange';
    if (diff === '普及/提高−' || diff === '普及/提高-') return 'diff-yellow';
    if (diff === '普及+/提高') return 'diff-green';
    if (diff === '提高+/省选−') return 'diff-blue';
    return 'diff-gray';
  }

  function verdictFullLabel(v) {
    const map = {
      AC: 'Accepted',
      WA: 'Wrong Answer',
      TLE: 'Time Limit Exceeded',
      MLE: 'Memory Limit Exceeded',
      RE: 'Runtime Error',
      CE: 'Compile Error',
      JUDGING: 'Judging'
    };
    return map[v] || v;
  }

  function formatMem(kb) {
    if (!kb || kb <= 0) return '0KB';
    if (kb >= 1024) return `${(kb / 1024).toFixed(2)}MB`;
    return `${kb}KB`;
  }

  function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  // ==================== Offline Math + Markdown Renderer ====================
  function formatTexExpr(raw) {
    let s = escHtml(raw.trim());
    // Replace common LaTeX constructs cleanly
    s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
    s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
    s = s.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
    s = s.replace(/\\mathbf\{([^{}]+)\}/g, '<strong>$1</strong>');
    s = s.replace(/\\text\{([^{}]+)\}/g, '<span style="font-style:normal">$1</span>');
    s = s.replace(/\\lfloor/g, '⌊').replace(/\\rfloor/g, '⌋');
    s = s.replace(/\\lceil/g, '⌈').replace(/\\rceil/g, '⌉');
    s = s.replace(/\\le\b/g, '≤').replace(/\\ge\b/g, '≥').replace(/\\ne\b/g, '≠');
    s = s.replace(/\\times\b/g, '×').replace(/\\cdot\b/g, '·').replace(/\\pm\b/g, '±');
    s = s.replace(/\\pi\b/g, 'π').replace(/\\Delta\b/g, 'Δ').replace(/\\sim\b/g, '~');
    s = s.replace(/\\dots\b/g, '…').replace(/\\cdots\b/g, '⋯').replace(/\\sum/g, '∑');
    s = s.replace(/\\gcd\b/g, 'gcd').replace(/\\bmod\b/g, ' mod ').replace(/\\%/g, '%');
    s = s.replace(/\\,/g, ' ');
    // Superscripts & subscripts
    s = s.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>');
    s = s.replace(/\^([A-Za-z0-9])/g, '<sup>$1</sup>');
    s = s.replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>');
    s = s.replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>');
    return s;
  }

  function renderInline(line) {
    // Protect inline code spans first
    const codeTokens = [];
    let s = line.replace(/`([^`]+)`/g, (_, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<code>${escHtml(code)}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });

    // Protect inline math $...$
    const mathTokens = [];
    s = s.replace(/\$([^$\n]+)\$/g, (_, tex) => {
      const idx = mathTokens.length;
      mathTokens.push(`<span class="math-inline">${formatTexExpr(tex)}</span>`);
      return `\u0000MATH${idx}\u0000`;
    });

    s = escHtml(s);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    s = s.replace(/\u0000MATH(\d+)\u0000/g, (_, idx) => mathTokens[Number(idx)]);
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)]);
    return s;
  }

  function renderStatement(md) {
    if (!md) return '';
    // Handle $$...$$ display math blocks
    const blocks = [];
    let text = String(md).replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => {
      const idx = blocks.length;
      blocks.push(`<div class="math-block">${formatTexExpr(tex)}</div>`);
      return `\n\u0000BLOCK${idx}\u0000\n`;
    });

    const lines = text.split(/\r?\n/);
    const out = [];
    let inUl = false;
    let inOl = false;

    const closeLists = () => {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        closeLists();
        continue;
      }
      const blkMatch = /^\u0000BLOCK(\d+)\u0000$/.exec(line);
      if (blkMatch) {
        closeLists();
        out.push(blocks[Number(blkMatch[1])]);
        continue;
      }
      if (/^-\s+/.test(line)) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push(`<li>${renderInline(line.replace(/^-\s+/, ''))}</li>`);
        continue;
      }
      if (/^\d+\.\s+/.test(line)) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (!inOl) { out.push('<ol>'); inOl = true; }
        out.push(`<li>${renderInline(line.replace(/^\d+\.\s+/, ''))}</li>`);
        continue;
      }
      closeLists();
      out.push(`<p>${renderInline(line)}</p>`);
    }
    closeLists();
    return out.join('');
  }

  // ==================== Code Editor Enhancements ====================
  function attachCodeEditor(textarea, gutter, onShortcutRun, onShortcutSubmit) {
    function syncLines() {
      const count = textarea.value.split('\n').length;
      let nums = '';
      for (let i = 1; i <= Math.max(count, 16); i++) nums += `${i}\n`;
      gutter.textContent = nums;
    }

    textarea.addEventListener('input', syncLines);
    textarea.addEventListener('scroll', () => {
      gutter.scrollTop = textarea.scrollTop;
    });

    textarea.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey && onShortcutSubmit) onShortcutSubmit();
        else if (onShortcutRun) onShortcutRun();
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const val = textarea.value;
        if (start === end && !e.shiftKey) {
          textarea.value = val.slice(0, start) + '    ' + val.slice(end);
          textarea.selectionStart = textarea.selectionEnd = start + 4;
        } else {
          const lineStart = val.lastIndexOf('\n', start - 1) + 1;
          const block = val.slice(lineStart, end);
          const replaced = e.shiftKey
            ? block.replace(/^ {1,4}/gm, '')
            : block.replace(/^/gm, '    ');
          textarea.value = val.slice(0, lineStart) + replaced + val.slice(end);
          textarea.selectionStart = lineStart;
          textarea.selectionEnd = lineStart + replaced.length;
        }
        syncLines();
        textarea.dispatchEvent(new Event('input'));
        return;
      }

      if (e.key === 'Enter') {
        const start = textarea.selectionStart;
        const val = textarea.value;
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        const currentLine = val.slice(lineStart, start);
        const indent = currentLine.match(/^(\s*)/)[1];
        const extra = currentLine.trimEnd().endsWith('{') || currentLine.trimEnd().endsWith(':') ? '    ' : '';
        e.preventDefault();
        const insert = '\n' + indent + extra;
        textarea.value = val.slice(0, start) + insert + val.slice(textarea.selectionEnd);
        textarea.selectionStart = textarea.selectionEnd = start + insert.length;
        syncLines();
        textarea.dispatchEvent(new Event('input'));
      }
    });

    syncLines();
    return { syncLines };
  }

  function getLangObj(id) {
    return (state.bootstrap?.languages || []).find((l) => l.id === id) || state.bootstrap?.languages?.[0];
  }

  function draftKey(pid, lang) {
    const u = state.bootstrap?.currentUser?.username || 'guest';
    return `fsu_oj_draft_${u}_${pid}_${lang}`;
  }

  // ==================== Auth Modal Controller ====================
  let authMode = 'login';
  let onAuthSuccessCallback = null;

  function openAuthModal(defaultMode = 'login', onSuccess = null) {
    authMode = defaultMode;
    onAuthSuccessCallback = onSuccess;
    const backdrop = document.getElementById('auth-modal-backdrop');
    const errEl = document.getElementById('auth-error');
    errEl.classList.add('hidden');
    errEl.textContent = '';
    backdrop.classList.remove('hidden');
    syncAuthTabs();
    document.getElementById('auth-username').focus();
  }

  function closeAuthModal() {
    document.getElementById('auth-modal-backdrop').classList.add('hidden');
    onAuthSuccessCallback = null;
  }

  function syncAuthTabs() {
    const isReg = authMode === 'register';
    document.getElementById('auth-tab-login').classList.toggle('active', !isReg);
    document.getElementById('auth-tab-register').classList.toggle('active', isReg);
    document.getElementById('auth-nick-wrap').classList.toggle('hidden', !isReg);
    document.getElementById('auth-submit-btn').textContent = isReg ? '注册并登录' : '立即登录';
    document.getElementById('auth-modal-title').textContent = isReg
      ? '注册新账号 · 佛山大学复试机试平台'
      : '账号登录 · 佛山大学复试机试平台';
  }

  function initAuthModal() {
    document.getElementById('auth-modal-close').onclick = closeAuthModal;
    document.getElementById('auth-modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'auth-modal-backdrop') closeAuthModal();
    });
    document.getElementById('auth-tab-login').onclick = () => {
      authMode = 'login';
      syncAuthTabs();
    };
    document.getElementById('auth-tab-register').onclick = () => {
      authMode = 'register';
      syncAuthTabs();
    };
    document.getElementById('auth-form').onsubmit = async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('auth-error');
      const btn = document.getElementById('auth-submit-btn');
      errEl.classList.add('hidden');
      btn.disabled = true;
      try {
        const username = document.getElementById('auth-username').value.trim();
        const nickname = document.getElementById('auth-nickname').value.trim();
        const password = document.getElementById('auth-password').value;
        const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
        const res = await api(endpoint, {
          method: 'POST',
          body: JSON.stringify(authMode === 'register' ? { username, nickname, password } : { username, password })
        });
        document.getElementById('auth-password').value = '';
        state.problemCache.clear();
        state.activeMockSession = null;
        localStorage.removeItem('fsu_oj_active_mock');
        await refreshBootstrap(true);
        const cb = onAuthSuccessCallback;
        closeAuthModal();
        showToast(`欢迎回来，${res.user.nickname}！`, 'ok');
        if (cb) cb(res.user);
        else route();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
      }
    };
  }

  function renderTopbarAuth() {
    const box = document.getElementById('topbar-auth');
    const u = state.bootstrap?.currentUser;
    if (!u) {
      box.innerHTML = `
        <button class="btn btn-primary btn-sm" id="btn-open-login">登录 / 注册</button>
      `;
      document.getElementById('btn-open-login').onclick = () => openAuthModal('login');
      return;
    }
    box.innerHTML = `
      <span class="user-chip" title="当前登录账号：${escHtml(u.username)}">
        <span>👤 ${escHtml(u.nickname)}</span>
        ${u.role === 'admin' ? '<span class="role-tag">管理员</span>' : ''}
      </span>
      <button class="btn btn-outline btn-sm" id="btn-logout">退出</button>
    `;
    document.getElementById('btn-logout').onclick = async () => {
      await api('/api/auth/logout', { method: 'POST' });
      state.problemCache.clear();
      state.activeMockSession = null;
      localStorage.removeItem('fsu_oj_active_mock');
      await refreshBootstrap(true);
      showToast('已退出登录');
      route();
    };
  }

  // ==================== Bootstrap & Global UI ====================
  async function refreshBootstrap(includeFull = false) {
    const needFull = includeFull || state.problemCache.size === 0;
    state.bootstrap = await api(`/api/bootstrap${needFull ? '?full=1' : ''}`);
    const b = state.bootstrap;
    if (b.problemDetails) {
      for (const [pid, detail] of Object.entries(b.problemDetails)) {
        state.problemCache.set(pid, detail);
      }
      delete b.problemDetails;
    }
    document.getElementById('topbar-progress').textContent = b.currentUser
      ? `已 AC ${b.solvedCount} / ${b.totalProblems}`
      : `未登录 · 共 ${b.totalProblems} 题`;
    const avail = b.languages.filter((l) => l.available);
    const pool = b.judgePool || { maxConcurrent: 4, active: 0, queued: 0 };
    const langPill = document.getElementById('topbar-langs');
    langPill.textContent = `${pool.maxConcurrent} 路并发 · ${avail.length} 语言就绪`;
    langPill.onclick = () => {
      const msg =
        `并发评测池：${pool.maxConcurrent} 路并行（当前运行 ${pool.active}，排队 ${pool.queued}）\n已注册考生：${b.registeredUsersCount || 0} 人\n\n` +
        b.languages.map((l) => `${l.available ? '✓' : '✗'} ${l.name} — ${l.version}`).join('\n');
      alert(`服务器评测环境状态：\n\n${msg}`);
    };
    renderTopbarAuth();
    // Sync active mock session from server if exists
    if (state.activeMockSession) {
      const found = (b.mockSessions || []).find((s) => s.id === state.activeMockSession.id);
      if (found) {
        state.activeMockSession = found.finishedAt ? null : found;
        localStorage.setItem('fsu_oj_active_mock', JSON.stringify(state.activeMockSession));
      } else {
        state.activeMockSession = null;
        localStorage.removeItem('fsu_oj_active_mock');
      }
    }
    renderMockBanner();
  }

  function renderMockBanner() {
    const bar = document.getElementById('active-mock-bar');
    if (state.mockTimerHandle) {
      clearInterval(state.mockTimerHandle);
      state.mockTimerHandle = null;
    }
    const sess = state.activeMockSession;
    if (!sess || sess.finishedAt) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }
    bar.classList.remove('hidden');

    const updateBar = () => {
      const leftMs = Math.max(0, new Date(sess.endsAt).getTime() - Date.now());
      const h = Math.floor(leftMs / 3600000);
      const m = Math.floor((leftMs % 3600000) / 60000);
      const s = Math.floor((leftMs % 60000) / 1000);
      const pad = (x) => String(x).padStart(2, '0');
      const totalScore = sess.problemIds.reduce((acc, pid) => acc + (sess.scores?.[pid]?.score || 0), 0);
      const maxScore = sess.problemIds.length * 100;

      bar.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <strong>模拟赛进行中：${escHtml(sess.examTitle)}</strong>
          <span style="font-family:var(--font-mono);background:rgba(0,0,0,0.25);padding:2px 8px;border-radius:4px;">
            剩余 ${pad(h)}:${pad(m)}:${pad(s)}
          </span>
          <span>当前得分：<strong>${totalScore}</strong> / ${maxScore}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <div class="mock-banner-problems">
            ${sess.problemIds
              .map((pid) => {
                const sc = sess.scores?.[pid]?.score || 0;
                return `<button class="mock-prob-chip ${sc === 100 ? 'ac' : ''}" data-mock-jump="${pid}">${pid} (${sc})</button>`;
              })
              .join('')}
          </div>
          <button class="btn btn-sm btn-ghost-light" id="btn-finish-mock">交卷结算</button>
        </div>
      `;

      bar.querySelectorAll('[data-mock-jump]').forEach((btn) => {
        btn.onclick = () => navigate(`#/problem/${btn.dataset.mockJump}`);
      });
      const finishBtn = bar.querySelector('#btn-finish-mock');
      if (finishBtn) {
        finishBtn.onclick = async () => {
          if (!confirm('确认立即交卷并结算本次模拟赛成绩吗？')) return;
          await api(`/api/mock-sessions/${sess.id}/finish`, { method: 'POST' });
          state.activeMockSession = null;
          localStorage.removeItem('fsu_oj_active_mock');
          await refreshBootstrap();
          showToast('模拟赛已交卷结算！', 'ok');
          navigate('#/contests');
        };
      }
    };

    updateBar();
    state.mockTimerHandle = setInterval(updateBar, 1000);
  }

  // ==================== Router ====================
  function navigate(hash) {
    if (window.location.hash === hash) {
      route();
    } else {
      window.location.hash = hash;
    }
  }

  function setActiveNav(routeName) {
    document.querySelectorAll('.lg-nav-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.route === routeName);
    });
  }

  async function route() {
    if (!state.bootstrap) await refreshBootstrap();
    const raw = (window.location.hash || '#/problems').replace(/^#\/?/, '');
    const [section, param] = raw.split('/');

    if (section === 'problem' && param) {
      setActiveNav('problems');
      await renderProblemDetail(param.toUpperCase());
    } else if (section === 'training') {
      setActiveNav('training');
      await renderTrainingLists();
    } else if (section === 'contests') {
      setActiveNav('contests');
      await renderContests();
    } else if (section === 'ide') {
      setActiveNav('ide');
      renderOnlineIde();
    } else if (section === 'records') {
      setActiveNav('records');
      await renderRecordsList(param || '');
    } else if (section === 'record' && param) {
      setActiveNav('records');
      await renderRecordDetail(param);
    } else if (section === 'ranklist') {
      setActiveNav('ranklist');
      await renderRanklist();
    } else if (section === 'manage') {
      setActiveNav('manage');
      renderManageProblems();
    } else {
      setActiveNav('problems');
      await renderProblemsList();
    }
  }

  // ==================== View 1: Luogu Problem List (0ms client-side filter) ====================
  async function renderProblemsList() {
    const b = state.bootstrap;
    const f = state.filters;
    const allProbs = b.problems || [];
    const listObj = f.listId !== 'all' ? b.trainingLists.find((l) => l.id === f.listId) : null;
    const listSet = listObj ? new Set(listObj.problemIds) : null;

    let filtered = allProbs;
    if (listSet) filtered = filtered.filter((p) => listSet.has(p.id));
    if (f.difficulty !== 'all') filtered = filtered.filter((p) => p.difficulty === f.difficulty);
    if (f.tag !== 'all') filtered = filtered.filter((p) => (p.tags || []).includes(f.tag));
    if (f.status !== 'all') filtered = filtered.filter((p) => p.userStatus === f.status);
    if (f.q) {
      const q = f.q.trim().toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.id.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    state.problems = filtered;
    const activeList = listObj;

    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">题目列表 · 洛谷入门题库 (B2001–B2100)</h1>
            <div class="lg-banner-sub">
              ${activeList ? `当前题单：${escHtml(activeList.title)} — ${escHtml(activeList.subtitle)}` : '佛山大学考研复试机试专项训练 · 完整收录 B2001–B2100 共 100 道入门经典题，每题配备 10 组真实测试点'}
            </div>
          </div>
          <div class="lg-banner-stats">
            <div class="lg-stat-box">
              <div class="lg-stat-label">题库总数</div>
              <div class="lg-stat-value">${b.totalProblems}</div>
            </div>
            <div class="lg-stat-box">
              <div class="lg-stat-label">已通过</div>
              <div class="lg-stat-value" style="color:#8ce99a;">${b.solvedCount}</div>
            </div>
            <div class="lg-stat-box">
              <div class="lg-stat-label">累计提交</div>
              <div class="lg-stat-value">${b.totalSubmissions}</div>
            </div>
          </div>
        </div>
      </section>

      <div class="lg-container">
        <div class="lg-card">
          <div class="filter-row">
            <span class="filter-label">所属题单</span>
            <button class="filter-pill ${f.listId === 'all' ? 'active' : ''}" data-list="all">全部 (${b.totalProblems})</button>
            ${b.trainingLists
              .map(
                (l) => `
                <button class="filter-pill ${f.listId === l.id ? 'active' : ''}" data-list="${l.id}">
                  ${escHtml(l.code)} (${l.solvedCount}/${l.totalCount})
                </button>`
              )
              .join('')}
          </div>

          <div class="filter-row">
            <span class="filter-label">题目难度</span>
            ${['all', '入门', '普及−']
              .map(
                (d) => `
                <button class="filter-pill ${f.difficulty === d ? 'active' : ''}" data-diff="${d}">
                  ${d === 'all' ? '全部难度' : d}
                </button>`
              )
              .join('')}
            <span class="filter-label" style="margin-left:14px;">做题状态</span>
            ${[
              ['all', '全部'],
              ['NONE', '未尝试'],
              ['TRY', '尝试中'],
              ['AC', '已通过']
            ]
              .map(
                ([k, lbl]) => `
                <button class="filter-pill ${f.status === k ? 'active' : ''}" data-status="${k}">${lbl}</button>`
              )
              .join('')}
          </div>

          <div class="filter-controls">
            <input id="prob-search" class="input-control" style="width:260px;" placeholder="搜索题号、题目名称或算法标签..." value="${escHtml(f.q)}" />
            <select id="prob-tag-select" class="select-control">
              <option value="all">全部算法标签</option>
              ${b.tags
                .map((t) => `<option value="${escHtml(t.name)}" ${f.tag === t.name ? 'selected' : ''}>${escHtml(t.name)} (${t.count})</option>`)
                .join('')}
            </select>
            <button id="btn-reset-filters" class="btn btn-outline btn-sm">重置筛选</button>
            <span style="margin-left:auto;color:var(--lg-muted);font-size:12px;">共找到 <strong>${state.problems.length}</strong> 道题目</span>
          </div>
        </div>

        <div class="lg-card" style="padding: 12px 16px;">
          <div class="lg-table-wrap">
            <table class="lg-table">
              <thead>
                <tr>
                  <th style="width:44px;text-align:center;">状态</th>
                  <th style="width:88px;">题号</th>
                  <th>题目名称</th>
                  <th style="width:260px;">
                    <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;user-select:none;">
                      <input type="checkbox" id="toggle-list-tags" ${state.showTagsInList ? 'checked' : ''} />
                      <span>显示算法标签</span>
                    </label>
                  </th>
                  <th style="width:92px;">难度</th>
                  <th style="width:120px;">通过率</th>
                </tr>
              </thead>
              <tbody>
                ${
                  state.problems.length === 0
                    ? `<tr><td colspan="6" style="text-align:center;padding:36px;color:var(--lg-muted);">暂无符合筛选条件的题目</td></tr>`
                    : state.problems
                        .map((p) => {
                          const icon =
                            p.userStatus === 'AC'
                              ? `<span class="status-icon status-ac" title="已通过">✓</span>`
                              : p.userStatus === 'TRY'
                              ? `<span class="status-icon status-try" title="已尝试，最高 ${p.bestScore} 分">−</span>`
                              : `<span class="status-icon status-none" title="未尝试">·</span>`;
                          const rate =
                            p.submissionsCount > 0 ? Math.round((p.acceptedCount / p.submissionsCount) * 100) : 0;
                          const isFsu = p.tags.includes('佛大高频');
                          const tagHtml = state.showTagsInList
                            ? p.tags
                                .map(
                                  (t) =>
                                    `<span class="tag-chip ${t === '佛大高频' ? 'fsu' : ''}" data-pick-tag="${escHtml(t)}">${escHtml(t)}</span>`
                                )
                                .join('')
                            : isFsu
                            ? `<span class="tag-chip fsu" data-pick-tag="佛大高频">佛大高频</span>`
                            : `<span style="color:#cbd5e1;font-size:12px;">已隐藏</span>`;
                          return `
                            <tr>
                              <td style="text-align:center;">${icon}</td>
                              <td class="prob-id-cell"><a href="#/problem/${p.id}" style="color:inherit;">${p.id}</a></td>
                              <td>
                                <a class="prob-title-link" href="#/problem/${p.id}">${escHtml(p.title)}</a>
                              </td>
                              <td>${tagHtml}</td>
                              <td><span class="diff-badge ${diffClass(p.difficulty)}">${escHtml(p.difficulty)}</span></td>
                              <td>
                                <div class="ac-bar-wrap" title="通过 ${p.acceptedCount} / 提交 ${p.submissionsCount}">
                                  <div class="ac-bar-track">
                                    <div class="ac-bar-fill ${rate === 100 && p.submissionsCount > 0 ? 'full' : ''}" style="width:${rate}%;"></div>
                                  </div>
                                  <span class="ac-bar-text">${p.submissionsCount > 0 ? `${p.acceptedCount}/${p.submissionsCount} (${rate}%)` : '暂无提交'}</span>
                                </div>
                              </td>
                            </tr>
                          `;
                        })
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    viewRoot.querySelectorAll('[data-list]').forEach((btn) => {
      btn.onclick = () => {
        state.filters.listId = btn.dataset.list;
        renderProblemsList();
      };
    });
    viewRoot.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.onclick = () => {
        state.filters.difficulty = btn.dataset.diff;
        renderProblemsList();
      };
    });
    viewRoot.querySelectorAll('[data-status]').forEach((btn) => {
      btn.onclick = () => {
        state.filters.status = btn.dataset.status;
        renderProblemsList();
      };
    });
    viewRoot.querySelectorAll('[data-pick-tag]').forEach((chip) => {
      chip.onclick = () => {
        state.filters.tag = chip.dataset.pickTag;
        renderProblemsList();
      };
    });

    const searchInput = document.getElementById('prob-search');
    let searchTimer = null;
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.filters.q = searchInput.value;
        renderProblemsList();
      }, 220);
    });

    document.getElementById('prob-tag-select').addEventListener('change', (e) => {
      state.filters.tag = e.target.value;
      renderProblemsList();
    });

    document.getElementById('btn-reset-filters').onclick = () => {
      state.filters = { listId: 'all', difficulty: 'all', tag: 'all', status: 'all', q: '' };
      renderProblemsList();
    };

    document.getElementById('toggle-list-tags').addEventListener('change', (e) => {
      state.showTagsInList = e.target.checked;
      renderProblemsList();
    });
  }

  // ==================== View 2: Luogu Problem Detail & Coding ====================
  async function renderProblemDetail(pid) {
    let p = state.problemCache.get(pid);
    if (!p) {
      try {
        const data = await api(`/api/problems/${encodeURIComponent(pid)}`);
        p = data.problem;
        state.problemCache.set(pid, p);
      } catch (err) {
        viewRoot.innerHTML = `<div class="lg-container" style="margin-top:32px;"><div class="lg-card"><h2>${escHtml(err.message)}</h2><a class="btn btn-primary" href="#/problems">返回题库</a></div></div>`;
        return;
      }
    } else {
      // Sync live stats from bootstrap
      const summary = (state.bootstrap?.problems || []).find((x) => x.id === pid);
      if (summary) {
        p = {
          ...p,
          userStatus: summary.userStatus,
          bestScore: summary.bestScore,
          submissionsCount: summary.submissionsCount,
          acceptedCount: summary.acceptedCount
        };
      }
    }
    state.currentProblem = p;
    const langs = state.bootstrap.languages;

    // Restore pending code (from "Re-edit submission") or saved draft or template
    if (state.pendingCodeRestore && state.pendingCodeRestore.problemId === p.id) {
      state.preferredLang = state.pendingCodeRestore.language;
    }
    const langObj = getLangObj(state.preferredLang);
    let initialCode = '';
    if (state.pendingCodeRestore && state.pendingCodeRestore.problemId === p.id) {
      initialCode = state.pendingCodeRestore.code;
      state.enableO2 = Boolean(state.pendingCodeRestore.enableO2);
      state.pendingCodeRestore = null;
    } else {
      initialCode = localStorage.getItem(draftKey(p.id, langObj.id)) || langObj.template;
    }

    const statementHtml = `
      ${p.background ? `<div class="stmt-section"><h3>题目背景</h3><div class="stmt-body">${renderStatement(p.background)}</div></div>` : ''}
      <div class="stmt-section">
        <h3>题目描述</h3>
        <div class="stmt-body">${renderStatement(p.description)}</div>
      </div>
      <div class="stmt-section">
        <h3>输入格式</h3>
        <div class="stmt-body">${renderStatement(p.inputFormat)}</div>
      </div>
      <div class="stmt-section">
        <h3>输出格式</h3>
        <div class="stmt-body">${renderStatement(p.outputFormat)}</div>
      </div>
      <div class="stmt-section">
        <h3>输入输出样例</h3>
        ${(p.samples || [])
          .map(
            (s, i) => `
          <div class="sample-pair">
            <div class="sample-box">
              <div class="sample-box-head">
                <span>输入 #${i + 1}</span>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-outline btn-sm" data-copy-sample-in="${i}">复制</button>
                  <button class="btn btn-primary btn-sm" data-load-sample="${i}">一键自测</button>
                </div>
              </div>
              <pre>${escHtml(s.input || '(无输入)')}</pre>
            </div>
            <div class="sample-box">
              <div class="sample-box-head">
                <span>输出 #${i + 1}</span>
                <button class="btn btn-outline btn-sm" data-copy-sample-out="${i}">复制</button>
              </div>
              <pre>${escHtml(s.output)}</pre>
            </div>
          </div>`
          )
          .join('')}
      </div>
      ${p.hint ? `<div class="stmt-section"><h3>说明/提示</h3><div class="stmt-body">${renderStatement(p.hint)}</div></div>` : ''}
    `;

    const editorHtml = `
      <div class="editor-toolbar">
        <div class="editor-toolbar-left">
          <select id="code-lang-select" class="select-control">
            ${langs
              .map(
                (l) =>
                  `<option value="${l.id}" ${l.id === langObj.id ? 'selected' : ''} ${!l.available ? 'disabled' : ''}>${escHtml(l.name)}${!l.available ? ' (未安装)' : ''}</option>`
              )
              .join('')}
          </select>
          <label class="o2-label" id="o2-wrap" style="${langObj.supportsO2 ? '' : 'opacity:0.45;'}">
            <input type="checkbox" id="code-o2-check" ${state.enableO2 ? 'checked' : ''} ${langObj.supportsO2 ? '' : 'disabled'} />
            <span>开启 O2 优化</span>
          </label>
        </div>
        <div class="editor-toolbar-right">
          <button class="btn btn-outline btn-sm" id="btn-load-template">重置模板</button>
          <button class="btn btn-outline btn-sm" id="btn-toggle-theme">${state.editorTheme === 'dark' ? '浅色编辑器' : '深色编辑器'}</button>
          <button class="btn btn-outline btn-sm" id="btn-run-selftest">自测运行</button>
          <button class="btn btn-primary" id="btn-submit-code">提交答案</button>
        </div>
      </div>

      <div id="code-editor-box" class="code-editor-box ${state.editorTheme === 'light' ? 'light' : ''}">
        <div id="code-gutter" class="code-gutter"></div>
        <textarea id="code-textarea" class="code-textarea" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off">${escHtml(initialCode)}</textarea>
      </div>
      <div style="margin-top:6px;font-size:12px;color:var(--lg-muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
        <span>快捷键：<code>Ctrl/Cmd + Enter</code> 运行自测，<code>Ctrl/Cmd + Shift + Enter</code> 提交评测，代码自动本地保存</span>
        <span id="code-char-count">${initialCode.length} 字符</span>
      </div>

      <div class="selftest-panel" id="selftest-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <strong style="font-size:13px;">在线自测（自定义输入运行，不计入提交记录）</strong>
          <div style="display:flex;gap:6px;align-items:center;">
            ${(p.samples || [])
              .map((_, i) => `<button class="btn btn-outline btn-sm" data-fill-stdin="${i}">载入样例 #${i + 1}</button>`)
              .join('')}
            <button class="btn btn-success btn-sm" id="btn-selftest-go">运行测试</button>
          </div>
        </div>
        <div class="selftest-grid">
          <div>
            <div style="font-size:12px;color:var(--lg-muted);margin-bottom:4px;">标准输入 (stdin)</div>
            <textarea id="selftest-in" class="selftest-area" placeholder="输入测试数据...">${escHtml(p.samples?.[0]?.input || '')}</textarea>
          </div>
          <div>
            <div style="font-size:12px;color:var(--lg-muted);margin-bottom:4px;display:flex;justify-content:space-between;">
              <span>程序输出 (stdout / stderr)</span>
              <span id="selftest-meta"></span>
            </div>
            <textarea id="selftest-out" class="selftest-area" readonly placeholder="点击「运行测试」查看输出..."></textarea>
          </div>
        </div>
      </div>

      <div id="inline-judge-preview" class="hidden" style="margin-top:14px;"></div>
    `;

    const solutionHtml = `
      <div id="solution-gate" style="text-align:center;padding:24px;">
        <p style="color:var(--lg-muted);margin-bottom:12px;">建议先独立思考并编写代码；如果遇到卡壳，可展开查看解题思路与 C++ / Python 参考实现。</p>
        <button class="btn btn-outline" id="btn-reveal-solution">展开参考题解与 AC 代码</button>
      </div>
      <div id="solution-content" class="hidden">
        <div class="stmt-section">
          <h3>解题思路</h3>
          <div class="stmt-body">${renderStatement(p.solution?.approach || '暂无思路说明')}</div>
        </div>
        ${
          p.solution?.cpp
            ? `<div class="stmt-section">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                  <h3 style="margin:0;border:none;">C++17 参考代码</h3>
                  <div style="display:flex;gap:6px;">
                    <button class="btn btn-outline btn-sm" id="btn-copy-sol-cpp">复制代码</button>
                    <button class="btn btn-primary btn-sm" id="btn-apply-sol-cpp">填入编辑器</button>
                  </div>
                </div>
                <pre class="code-viewer">${escHtml(p.solution.cpp)}</pre>
              </div>`
            : ''
        }
        ${
          p.solution?.python
            ? `<div class="stmt-section">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                  <h3 style="margin:0;border:none;">Python 3 参考代码</h3>
                  <div style="display:flex;gap:6px;">
                    <button class="btn btn-outline btn-sm" id="btn-copy-sol-py">复制代码</button>
                    <button class="btn btn-primary btn-sm" id="btn-apply-sol-py">填入编辑器</button>
                  </div>
                </div>
                <pre class="code-viewer">${escHtml(p.solution.python)}</pre>
              </div>`
            : ''
        }
      </div>
    `;

    const sidebarHtml = `
      <div class="lg-card">
        <div class="lg-card-title">题目信息</div>
        <div class="meta-list">
          <div class="meta-row"><span class="meta-key">题目编号</span><span class="meta-val" style="font-family:var(--font-mono);">${p.id}</span></div>
          <div class="meta-row"><span class="meta-key">题目难度</span><span class="diff-badge ${diffClass(p.difficulty)}">${escHtml(p.difficulty)}</span></div>
          <div class="meta-row">
            <span class="meta-key">个人状态</span>
            <span class="meta-val">${
              p.userStatus === 'AC'
                ? '<span class="verdict-pill v-AC">已通过 (100)</span>'
                : p.userStatus === 'TRY'
                ? `<span class="verdict-pill v-WA">尝试中 (${p.bestScore}分)</span>`
                : '<span style="color:var(--lg-muted);">未提交</span>'
            }</span>
          </div>
          <div class="meta-row"><span class="meta-key">测试点数量</span><span class="meta-val">${p.testCaseCount} 组</span></div>
          <div class="meta-row"><span class="meta-key">评测方式</span><span class="meta-val">${p.checker === 'float_tokens' ? 'Special Judge (浮点误差)' : '标准文本比较'}</span></div>
          <div class="meta-row"><span class="meta-key">时间限制</span><span class="meta-val">${(p.timeLimitMs / 1000).toFixed(2)} s</span></div>
          <div class="meta-row"><span class="meta-key">内存限制</span><span class="meta-val">${p.memoryLimitMb}.00 MB</span></div>
        </div>
        <div style="margin-top:14px;padding-top:12px;border-top:1px solid #f1f5f9;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span style="font-size:13px;color:var(--lg-muted);">算法标签</span>
            <button class="btn btn-outline btn-sm" id="btn-show-prob-tags">显示标签</button>
          </div>
          <div id="prob-tags-box" class="hidden">
            ${(p.tags || []).map((t) => `<span class="tag-chip ${t === '佛大高频' ? 'fsu' : ''}">${escHtml(t)}</span>`).join('')}
          </div>
        </div>
      </div>

      <div class="lg-card">
        <div class="lg-card-title">快捷操作</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button class="btn btn-primary" id="side-go-code">编写并提交代码</button>
          <button class="btn btn-outline" id="side-toggle-split">${state.splitMode ? '切换经典洛谷布局' : '切换分屏编程模式'}</button>
          <button class="btn btn-outline" id="side-view-records">查看本题提交记录</button>
          <button class="btn btn-outline" id="side-view-solution">查看参考题解</button>
          ${p.luoguUrl ? `<a class="btn btn-outline" href="${escHtml(p.luoguUrl)}" target="_blank" rel="noopener">打开洛谷原题页 ↗</a>` : ''}
        </div>
      </div>
    `;

    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">
              <span style="font-family:var(--font-mono);opacity:0.9;">${p.id}</span>
              <span>${escHtml(p.title)}</span>
              <span class="diff-badge ${diffClass(p.difficulty)}">${escHtml(p.difficulty)}</span>
            </h1>
            <div class="lg-banner-actions">
              <button class="btn btn-primary" id="banner-btn-submit">提交答案</button>
              <button class="btn btn-ghost-light" id="banner-btn-split">${state.splitMode ? '退出分屏' : '分屏编程模式'}</button>
              <button class="btn btn-ghost-light" id="banner-btn-copy-id">复制题号</button>
              ${p.prevId ? `<a class="btn btn-ghost-light" href="#/problem/${p.prevId}">← 上一题 (${p.prevId})</a>` : ''}
              ${p.nextId ? `<a class="btn btn-ghost-light" href="#/problem/${p.nextId}">下一题 (${p.nextId}) →</a>` : ''}
              <a class="btn btn-ghost-light" href="#/problems">返回题库</a>
            </div>
          </div>
          <div class="lg-banner-stats">
            <div class="lg-stat-box">
              <div class="lg-stat-label">提交</div>
              <div class="lg-stat-value">${p.submissionsCount}</div>
            </div>
            <div class="lg-stat-box">
              <div class="lg-stat-label">通过</div>
              <div class="lg-stat-value" style="color:#8ce99a;">${p.acceptedCount}</div>
            </div>
            <div class="lg-stat-box">
              <div class="lg-stat-label">时间限制</div>
              <div class="lg-stat-value">${(p.timeLimitMs / 1000).toFixed(2)}s</div>
            </div>
            <div class="lg-stat-box">
              <div class="lg-stat-label">内存限制</div>
              <div class="lg-stat-value">${p.memoryLimitMb}MB</div>
            </div>
          </div>
        </div>
      </section>

      <div class="lg-container ${state.splitMode ? 'wide' : ''}">
        ${
          state.splitMode
            ? `
          <div class="prob-layout-split">
            <div class="lg-card split-pane">
              <div class="tabs-bar">
                <button class="tab-btn active" data-split-tab="stmt">题目描述</button>
                <button class="tab-btn" data-split-tab="sol">参考题解</button>
                <button class="tab-btn" data-split-tab="recs">本题记录</button>
              </div>
              <div id="split-tab-stmt">${statementHtml}</div>
              <div id="split-tab-sol" class="hidden">${solutionHtml}</div>
              <div id="split-tab-recs" class="hidden"><div id="prob-records-list">加载中...</div></div>
            </div>
            <div class="lg-card split-pane">${editorHtml}</div>
          </div>`
            : `
          <div class="prob-layout-classic">
            <div>
              <div class="lg-card">
                <div class="tabs-bar">
                  <button class="tab-btn active" data-tab="stmt">题目描述</button>
                  <button class="tab-btn" data-tab="code">在线编程 / 提交答案</button>
                  <button class="tab-btn" data-tab="recs">本题记录 (${p.submissionsCount})</button>
                  <button class="tab-btn" data-tab="sol">参考题解</button>
                </div>
                <div id="tab-stmt">${statementHtml}</div>
                <div id="tab-code" class="hidden">${editorHtml}</div>
                <div id="tab-recs" class="hidden"><div id="prob-records-list">加载中...</div></div>
                <div id="tab-sol" class="hidden">${solutionHtml}</div>
              </div>
            </div>
            <div>${sidebarHtml}</div>
          </div>`
        }
      </div>
    `;

    // Bind Tabs
    async function loadProblemRecords() {
      const box = document.getElementById('prob-records-list');
      if (!box) return;
      const r = await api(`/api/submissions?problemId=${encodeURIComponent(p.id)}`);
      if (!r.submissions.length) {
        box.innerHTML = `<div style="text-align:center;padding:24px;color:var(--lg-muted);">本题暂无提交记录</div>`;
        return;
      }
      box.innerHTML = renderSubmissionsTableHtml(r.submissions);
    }

    function activateClassicTab(tabName) {
      viewRoot.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
      ['stmt', 'code', 'recs', 'sol'].forEach((t) => {
        const el = document.getElementById(`tab-${t}`);
        if (el) el.classList.toggle('hidden', t !== tabName);
      });
      if (tabName === 'recs') loadProblemRecords();
      if (tabName === 'code') {
        const ta = document.getElementById('code-textarea');
        if (ta) ta.focus();
      }
    }

    viewRoot.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.onclick = () => activateClassicTab(btn.dataset.tab);
    });

    viewRoot.querySelectorAll('[data-split-tab]').forEach((btn) => {
      btn.onclick = () => {
        const target = btn.dataset.splitTab;
        viewRoot.querySelectorAll('[data-split-tab]').forEach((b) => b.classList.toggle('active', b.dataset.splitTab === target));
        ['stmt', 'sol', 'recs'].forEach((t) => {
          const el = document.getElementById(`split-tab-${t}`);
          if (el) el.classList.toggle('hidden', t !== target);
        });
        if (target === 'recs') loadProblemRecords();
      };
    });

    // Banner & Sidebar buttons
    document.getElementById('banner-btn-copy-id').onclick = () => copyText(p.id, `已复制题号 ${p.id}`);
    document.getElementById('banner-btn-split').onclick = () => {
      state.splitMode = !state.splitMode;
      localStorage.setItem('fsu_oj_split', String(state.splitMode));
      renderProblemDetail(p.id);
    };
    document.getElementById('banner-btn-submit').onclick = () => {
      if (!state.splitMode) activateClassicTab('code');
      else document.getElementById('code-textarea')?.focus();
    };

    const sideGoCode = document.getElementById('side-go-code');
    if (sideGoCode) sideGoCode.onclick = () => activateClassicTab('code');
    const sideSplit = document.getElementById('side-toggle-split');
    if (sideSplit) sideSplit.onclick = () => document.getElementById('banner-btn-split').click();
    const sideRecs = document.getElementById('side-view-records');
    if (sideRecs) sideRecs.onclick = () => activateClassicTab('recs');
    const sideSol = document.getElementById('side-view-solution');
    if (sideSol) sideSol.onclick = () => activateClassicTab('sol');

    const showTagsBtn = document.getElementById('btn-show-prob-tags');
    if (showTagsBtn) {
      showTagsBtn.onclick = () => {
        const box = document.getElementById('prob-tags-box');
        const hidden = box.classList.toggle('hidden');
        showTagsBtn.textContent = hidden ? '显示标签' : '隐藏标签';
      };
    }

    // Editor wiring
    const textarea = document.getElementById('code-textarea');
    const gutter = document.getElementById('code-gutter');
    const langSel = document.getElementById('code-lang-select');
    const o2Check = document.getElementById('code-o2-check');
    const o2Wrap = document.getElementById('o2-wrap');
    const charCount = document.getElementById('code-char-count');
    const editorBox = document.getElementById('code-editor-box');

    const saveDraft = () => {
      localStorage.setItem(draftKey(p.id, langSel.value), textarea.value);
      charCount.textContent = `${textarea.value.length} 字符`;
    };
    textarea.addEventListener('input', saveDraft);

    async function doSelfTest(expectedSampleOutput = null) {
      const btn = document.getElementById('btn-selftest-go');
      const outEl = document.getElementById('selftest-out');
      const metaEl = document.getElementById('selftest-meta');
      const stdinVal = document.getElementById('selftest-in').value;

      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> 运行中...';
      outEl.value = '正在编译并运行...';
      metaEl.textContent = '';
      try {
        const { result } = await api('/api/run', {
          method: 'POST',
          body: JSON.stringify({
            language: langSel.value,
            code: textarea.value,
            stdin: stdinVal,
            enableO2: o2Check.checked
          })
        });
        if (result.status === 'CE') {
          outEl.value = `[编译错误 CE]\n${result.compileOutput}`;
          metaEl.innerHTML = `<span class="verdict-pill v-CE">CE</span>`;
        } else {
          const combined = result.stdout + (result.stderr ? `\n--- stderr ---\n${result.stderr}` : '');
          outEl.value = combined || '(无标准输出)';
          let matchBadge = '';
          if (expectedSampleOutput !== null && result.status === 'OK') {
            const norm = (s) =>
              s
                .replace(/\r\n/g, '\n')
                .split('\n')
                .map((l) => l.replace(/[ \t]+$/, ''))
                .join('\n')
                .trimEnd();
            const matched = norm(result.stdout) === norm(expectedSampleOutput);
            matchBadge = matched
              ? ' <span class="verdict-pill v-AC">与样例一致</span>'
              : ' <span class="verdict-pill v-WA">与样例不符</span>';
          }
          metaEl.innerHTML = `<span class="verdict-pill ${result.status === 'OK' ? 'v-AC' : 'v-' + result.status}">${result.status}</span> ${result.timeMs}ms / ${formatMem(result.memoryKb)}${matchBadge}`;
        }
      } catch (err) {
        outEl.value = `运行异常: ${err.message}`;
      } finally {
        btn.disabled = false;
        btn.textContent = '运行测试';
      }
    }

    async function doSubmit() {
      if (!state.bootstrap?.currentUser) {
        openAuthModal('register', () => doSubmit());
        showToast('请先注册或登录账号，即可提交并独立保存你的 AC 进度', 'err');
        return;
      }
      const btn = document.getElementById('btn-submit-code');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> 评测中...';
      try {
        const { submission } = await api('/api/submit', {
          method: 'POST',
          body: JSON.stringify({
            problemId: p.id,
            language: langSel.value,
            code: textarea.value,
            enableO2: o2Check.checked,
            mockSessionId: state.activeMockSession?.id || null
          })
        });
        await refreshBootstrap();
        if (submission) state.lastSubmissionCache = submission;
        showToast(
          submission.status === 'AC'
            ? `恭喜！${p.id} Accepted (100 分)`
            : `${p.id} 评测结果：${submission.status} (${submission.score} 分)`,
          submission.status === 'AC' ? 'ok' : 'err'
        );
        navigate(`#/record/${submission.id}`);
      } catch (err) {
        showToast(err.message, 'err');
      } finally {
        btn.disabled = false;
        btn.textContent = '提交答案';
      }
    }

    const editorApi = attachCodeEditor(textarea, gutter, () => doSelfTest(), () => doSubmit());

    langSel.addEventListener('change', () => {
      const nextLang = getLangObj(langSel.value);
      state.preferredLang = nextLang.id;
      localStorage.setItem('fsu_oj_lang', nextLang.id);
      o2Check.disabled = !nextLang.supportsO2;
      o2Wrap.style.opacity = nextLang.supportsO2 ? '1' : '0.45';
      const saved = localStorage.getItem(draftKey(p.id, nextLang.id));
      textarea.value = saved !== null ? saved : nextLang.template;
      editorApi.syncLines();
      saveDraft();
    });

    o2Check.addEventListener('change', () => {
      state.enableO2 = o2Check.checked;
      localStorage.setItem('fsu_oj_o2', String(state.enableO2));
    });

    document.getElementById('btn-load-template').onclick = () => {
      const cur = getLangObj(langSel.value);
      textarea.value = cur.template;
      editorApi.syncLines();
      saveDraft();
      showToast(`已重置为 ${cur.shortName} 默认模板`);
    };

    document.getElementById('btn-toggle-theme').onclick = (e) => {
      state.editorTheme = state.editorTheme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('fsu_oj_theme', state.editorTheme);
      editorBox.classList.toggle('light', state.editorTheme === 'light');
      e.target.textContent = state.editorTheme === 'dark' ? '浅色编辑器' : '深色编辑器';
    };

    document.getElementById('btn-run-selftest').onclick = () => doSelfTest();
    document.getElementById('btn-selftest-go').onclick = () => doSelfTest();
    document.getElementById('btn-submit-code').onclick = () => doSubmit();

    // Sample buttons
    viewRoot.querySelectorAll('[data-copy-sample-in]').forEach((btn) => {
      btn.onclick = () => copyText(p.samples[Number(btn.dataset.copySampleIn)].input, '样例输入已复制');
    });
    viewRoot.querySelectorAll('[data-copy-sample-out]').forEach((btn) => {
      btn.onclick = () => copyText(p.samples[Number(btn.dataset.copySampleOut)].output, '样例输出已复制');
    });
    viewRoot.querySelectorAll('[data-fill-stdin]').forEach((btn) => {
      btn.onclick = () => {
        const s = p.samples[Number(btn.dataset.fillStdin)];
        document.getElementById('selftest-in').value = s.input;
        showToast(`已载入样例 #${Number(btn.dataset.fillStdin) + 1} 到自测输入`);
      };
    });
    viewRoot.querySelectorAll('[data-load-sample]').forEach((btn) => {
      btn.onclick = () => {
        const s = p.samples[Number(btn.dataset.loadSample)];
        if (!state.splitMode) activateClassicTab('code');
        document.getElementById('selftest-in').value = s.input;
        doSelfTest(s.output);
      };
    });

    // Solution buttons
    const revBtn = document.getElementById('btn-reveal-solution');
    if (revBtn) {
      revBtn.onclick = () => {
        document.getElementById('solution-gate').classList.add('hidden');
        document.getElementById('solution-content').classList.remove('hidden');
      };
    }
    const copyCpp = document.getElementById('btn-copy-sol-cpp');
    if (copyCpp) copyCpp.onclick = () => copyText(p.solution.cpp, '已复制 C++17 参考代码');
    const applyCpp = document.getElementById('btn-apply-sol-cpp');
    if (applyCpp) {
      applyCpp.onclick = () => {
        langSel.value = 'cpp17';
        langSel.dispatchEvent(new Event('change'));
        textarea.value = p.solution.cpp;
        editorApi.syncLines();
        saveDraft();
        if (!state.splitMode) activateClassicTab('code');
        showToast('已将 C++17 参考代码填入编辑器');
      };
    }
    const copyPy = document.getElementById('btn-copy-sol-py');
    if (copyPy) copyPy.onclick = () => copyText(p.solution.python, '已复制 Python 3 参考代码');
    const applyPy = document.getElementById('btn-apply-sol-py');
    if (applyPy) {
      applyPy.onclick = () => {
        langSel.value = 'python3';
        langSel.dispatchEvent(new Event('change'));
        textarea.value = p.solution.python;
        editorApi.syncLines();
        saveDraft();
        if (!state.splitMode) activateClassicTab('code');
        showToast('已将 Python 3 参考代码填入编辑器');
      };
    }
  }

  // ==================== View 3: Luogu Record Detail (Colored Test Case Grid!) ====================
  async function renderRecordDetail(recordId) {
    let sub = state.lastSubmissionCache && state.lastSubmissionCache.id === recordId ? state.lastSubmissionCache : null;
    if (!sub) {
      try {
        const data = await api(`/api/submissions/${encodeURIComponent(recordId)}`);
        sub = data.submission;
      } catch (err) {
        viewRoot.innerHTML = `<div class="lg-container" style="margin-top:32px;"><div class="lg-card"><h2>${escHtml(err.message)}</h2><a class="btn btn-primary" href="#/records">返回评测记录</a></div></div>`;
        return;
      }
    }
    const scoreCls = sub.score === 100 ? 'score-100' : sub.score > 0 ? 'score-mid' : 'score-0';

    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">
              <span>评测详情</span>
              <span style="font-family:var(--font-mono);opacity:0.9;">#${sub.id}</span>
              <a href="#/problem/${sub.problemId}" style="color:#93c5fd;font-size:18px;font-weight:600;">${sub.problemId} ${escHtml(sub.problemTitle)}</a>
            </h1>
            <div class="lg-banner-actions">
              <a class="btn btn-primary" href="#/problem/${sub.problemId}">返回题目</a>
              ${sub.canViewCode ? '<button class="btn btn-ghost-light" id="btn-reedit-code">载入此代码重新编辑</button><button class="btn btn-ghost-light" id="btn-copy-sub-code">复制提交代码</button>' : ''}
              <a class="btn btn-ghost-light" href="#/records">全部评测记录</a>
            </div>
          </div>
          <div class="lg-banner-stats">
            <div class="lg-stat-box">
              <div class="lg-stat-label">状态</div>
              <div class="lg-stat-value"><span class="verdict-pill v-${sub.status}" style="font-size:14px;">${verdictFullLabel(sub.status)}</span></div>
            </div>
            <div class="lg-stat-box">
              <div class="lg-stat-label">得分</div>
              <div class="lg-stat-value" style="color:${sub.score === 100 ? '#8ce99a' : sub.score > 0 ? '#ffd43b' : '#ffa8a8'};">${sub.score}</div>
            </div>
            <div class="lg-stat-box">
              <div class="lg-stat-label">总用时</div>
              <div class="lg-stat-value">${sub.totalTimeMs}ms</div>
            </div>
            <div class="lg-stat-box">
              <div class="lg-stat-label">峰值内存</div>
              <div class="lg-stat-value">${formatMem(sub.maxMemoryKb)}</div>
            </div>
          </div>
        </div>
      </section>

      <div class="lg-container">
        <div class="lg-card">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;">
            <div style="display:flex;align-items:center;gap:16px;">
              <div class="score-big ${scoreCls}">${sub.score}</div>
              <div>
                <div style="font-size:17px;font-weight:700;">
                  <span class="verdict-pill v-${sub.status}">${sub.status}</span>
                  <span style="margin-left:6px;">${verdictFullLabel(sub.status)}</span>
                </div>
                <div style="font-size:12.5px;color:var(--lg-muted);margin-top:4px;">
                  提交者：<strong>${escHtml(sub.nickname || sub.username || '考生')}</strong> ·
                  语言：<strong>${escHtml(sub.languageName)}</strong>${sub.enableO2 ? ' <span class="tag-chip" style="margin:0 4px;">O2</span>' : ''} ·
                  代码长度：${sub.codeLength} B ·
                  通过测试点：${sub.passedCount ?? 0} / ${sub.totalCases ?? (sub.cases?.length || 0)} ·
                  提交时间：${formatTime(sub.createdAt)}
                </div>
              </div>
            </div>
          </div>
        </div>

        ${
          sub.status === 'CE'
            ? `<div class="lg-card">
                <div class="lg-card-title">编译信息 (Compile Error)</div>
                <div class="ce-box">${escHtml(sub.compileOutput || '编译失败')}</div>
              </div>`
            : `<div class="lg-card">
                <div class="lg-card-title">
                  <span>测试点信息（点击任意测试点查看输入 / 期望输出 / 实际输出对比）</span>
                  <span style="font-size:12px;color:var(--lg-muted);font-weight:400;">共 ${sub.cases.length} 个测试点</span>
                </div>
                <div class="tc-grid" id="tc-grid">
                  ${sub.cases
                    .map(
                      (c, idx) => `
                    <div class="tc-tile v-${c.status} ${idx === 0 ? 'selected' : ''}" data-case-idx="${idx}" title="${escHtml(c.message)}">
                      <span class="tc-tile-id">#${c.id}</span>
                      <div class="tc-tile-status">${c.status}</div>
                      <div class="tc-tile-meta">${c.timeMs}ms / ${formatMem(c.memoryKb)}</div>
                    </div>`
                    )
                    .join('')}
                </div>
                <div id="tc-inspector" class="tc-detail-box"></div>
              </div>`
        }

        <div class="lg-card">
          <div class="lg-card-title">
            <span>源代码 (${escHtml(sub.languageName)}${sub.enableO2 ? ' O2' : ''})</span>
            ${sub.canViewCode ? '<button class="btn btn-outline btn-sm" id="btn-copy-code-2">复制源码</button>' : ''}
          </div>
          ${
            sub.canViewCode
              ? `<pre class="code-viewer">${escHtml(sub.code)}</pre>`
              : `<div style="padding:20px;text-align:center;color:var(--lg-muted);background:#f8fafc;border-radius:5px;">🔒 为防止刷题互相抄袭，仅提交者本人与管理员可查看该提交的源代码。</div>`
          }
        </div>
      </div>
    `;

    // Bind test-case tile click inspector
    if (sub.cases && sub.cases.length > 0) {
      const renderInspector = (idx) => {
        const c = sub.cases[idx];
        const box = document.getElementById('tc-inspector');
        box.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <strong>测试点 #${c.id}</strong>
              <span class="verdict-pill v-${c.status}" style="margin-left:6px;">${c.status}</span>
              <span style="margin-left:8px;font-size:13px;color:#374151;">${escHtml(c.message)}</span>
            </div>
            <div style="font-family:var(--font-mono);font-size:12px;color:var(--lg-muted);">
              得分 ${c.score} · 耗时 ${c.timeMs}ms · 内存 ${formatMem(c.memoryKb)}
            </div>
          </div>
          <div class="tc-diff-cols">
            <div>
              <div style="font-size:12px;font-weight:600;color:#475569;">输入数据预览</div>
              <pre>${escHtml(c.inputPreview || '(空)')}</pre>
            </div>
            <div>
              <div style="font-size:12px;font-weight:600;color:#15803d;">期望标准输出</div>
              <pre>${escHtml(c.expectedPreview || '(空)')}</pre>
            </div>
            <div>
              <div style="font-size:12px;font-weight:600;color:${c.status === 'AC' ? '#15803d' : '#b91c1c'};">你的程序输出</div>
              <pre>${escHtml(c.actualPreview || '(无输出)')}${c.stderrPreview ? `\n[stderr] ${escHtml(c.stderrPreview)}` : ''}</pre>
            </div>
          </div>
        `;
      };

      const firstFail = sub.cases.findIndex((c) => c.status !== 'AC');
      const initIdx = firstFail >= 0 ? firstFail : 0;
      viewRoot.querySelectorAll('[data-case-idx]').forEach((tile) => {
        tile.classList.toggle('selected', Number(tile.dataset.caseIdx) === initIdx);
        tile.onclick = () => {
          viewRoot.querySelectorAll('[data-case-idx]').forEach((t) => t.classList.remove('selected'));
          tile.classList.add('selected');
          renderInspector(Number(tile.dataset.caseIdx));
        };
      });
      renderInspector(initIdx);
    }

    if (sub.canViewCode) {
      document.getElementById('btn-copy-sub-code').onclick = () => copyText(sub.code, '已复制源代码');
      document.getElementById('btn-copy-code-2').onclick = () => copyText(sub.code, '已复制源代码');
      document.getElementById('btn-reedit-code').onclick = () => {
        state.pendingCodeRestore = {
          problemId: sub.problemId,
          language: sub.language,
          code: sub.code,
          enableO2: sub.enableO2
        };
        navigate(`#/problem/${sub.problemId}`);
      };
    }
  }

  // ==================== View 4: Submission Records List ====================
  function renderSubmissionsTableHtml(submissions) {
    return `
      <div class="lg-table-wrap">
        <table class="lg-table">
          <thead>
            <tr>
              <th>记录编号</th>
              <th>提交者</th>
              <th>状态</th>
              <th>得分</th>
              <th>题目</th>
              <th>语言</th>
              <th>用时</th>
              <th>内存</th>
              <th>提交时间</th>
            </tr>
          </thead>
          <tbody>
            ${
              submissions.length === 0
                ? `<tr><td colspan="9" style="text-align:center;padding:30px;color:var(--lg-muted);">暂无评测记录</td></tr>`
                : submissions
                    .map(
                      (s) => `
                  <tr>
                    <td style="font-family:var(--font-mono);font-weight:700;"><a href="#/record/${s.id}">#${s.id}</a></td>
                    <td style="font-weight:600;color:#334155;">${escHtml(s.nickname || s.username || '考生')}</td>
                    <td><a href="#/record/${s.id}"><span class="verdict-pill v-${s.status}">${s.status}</span></a></td>
                    <td style="font-family:var(--font-mono);font-weight:700;color:${s.score === 100 ? 'var(--verdict-ac)' : s.score > 0 ? 'var(--diff-orange)' : 'var(--verdict-wa)'};">${s.score}</td>
                    <td><a href="#/problem/${s.problemId}"><strong>${s.problemId}</strong> ${escHtml(s.problemTitle)}</a></td>
                    <td>${escHtml(s.languageName)}${s.enableO2 ? ' <span class="tag-chip" style="margin:0;">O2</span>' : ''}</td>
                    <td style="font-family:var(--font-mono);">${s.totalTimeMs}ms</td>
                    <td style="font-family:var(--font-mono);">${formatMem(s.maxMemoryKb)}</td>
                    <td style="font-size:12px;color:var(--lg-muted);">${formatTime(s.createdAt)}</td>
                  </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>
    `;
  }

  async function renderRecordsList(filterPid = '') {
    const statusFilter = 'all';
    const data = await api(`/api/submissions${filterPid ? `?problemId=${encodeURIComponent(filterPid)}` : ''}`);

    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">评测记录</h1>
            <div class="lg-banner-sub">支持按题号、提交者、状态筛选；点击记录编号查看 10 点彩色测试结果（他人源码自动隐藏防剧透）</div>
          </div>
          <div>
            ${state.bootstrap?.currentUser ? '<button class="btn btn-ghost-light" id="btn-clear-records">清空我的做题记录</button>' : ''}
          </div>
        </div>
      </section>

      <div class="lg-container">
        <div class="lg-card">
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px;">
            <input id="rec-filter-pid" class="input-control" placeholder="按题号筛选，如 B2001" value="${escHtml(filterPid)}" />
            <input id="rec-filter-user" class="input-control" placeholder="按提交者昵称/用户名" />
            <select id="rec-filter-status" class="select-control">
              <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>全部评测状态</option>
              <option value="AC">Accepted (AC)</option>
              <option value="WA">Wrong Answer (WA)</option>
              <option value="CE">Compile Error (CE)</option>
              <option value="TLE">Time Limit Exceeded (TLE)</option>
              <option value="RE">Runtime Error (RE)</option>
            </select>
            ${
              state.bootstrap?.currentUser
                ? `<label class="o2-label"><input type="checkbox" id="rec-filter-mine" /><span>只看我的记录</span></label>`
                : ''
            }
            <button class="btn btn-primary btn-sm" id="btn-rec-search">筛选</button>
          </div>
          <div id="records-table-container">${renderSubmissionsTableHtml(data.submissions)}</div>
        </div>
      </div>
    `;

    const doFilter = async () => {
      const pid = document.getElementById('rec-filter-pid').value.trim();
      const uname = document.getElementById('rec-filter-user').value.trim();
      const st = document.getElementById('rec-filter-status').value;
      const mine = document.getElementById('rec-filter-mine')?.checked;
      const q = new URLSearchParams();
      if (pid) q.set('problemId', pid);
      if (uname) q.set('username', uname);
      if (st !== 'all') q.set('status', st);
      if (mine) q.set('mine', '1');
      const r = await api(`/api/submissions?${q.toString()}`);
      document.getElementById('records-table-container').innerHTML = renderSubmissionsTableHtml(r.submissions);
    };

    document.getElementById('btn-rec-search').onclick = doFilter;
    document.getElementById('rec-filter-status').onchange = doFilter;
    const mineCheck = document.getElementById('rec-filter-mine');
    if (mineCheck) mineCheck.onchange = doFilter;
    document.getElementById('rec-filter-pid').addEventListener('keydown', (e) => { if (e.key === 'Enter') doFilter(); });
    document.getElementById('rec-filter-user').addEventListener('keydown', (e) => { if (e.key === 'Enter') doFilter(); });

    const clearBtn = document.getElementById('btn-clear-records');
    if (clearBtn) {
      clearBtn.onclick = async () => {
        if (!confirm('确定仅清空你自己当前账号的提交记录与模拟赛成绩吗？不会影响其他同学的数据。')) return;
        await api('/api/reset-progress', { method: 'POST' });
        state.activeMockSession = null;
        localStorage.removeItem('fsu_oj_active_mock');
        await refreshBootstrap(true);
        showToast('已清空你的个人提交记录');
        renderRecordsList('');
      };
    }
  }

  // ==================== View 4B: Classmate Leaderboard (过题排行榜) ====================
  async function renderRanklist() {
    const data = await api('/api/leaderboard');
    const rows = data.leaderboard || [];
    const total = data.totalProblems || 100;
    const meId = state.bootstrap?.currentUser?.id || null;

    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">过题排行榜 · 佛山大学复试机试备考榜</h1>
            <div class="lg-banner-sub">按「已 AC 题数 → 累计最高分 → 提交通过率」实时排名，激励大家一起刷通 B2001–B2100</div>
          </div>
          <div class="lg-banner-stats">
            <div class="lg-stat-box">
              <div class="lg-stat-label">参与考生</div>
              <div class="lg-stat-value">${rows.length}</div>
            </div>
            <div class="lg-stat-box">
              <div class="lg-stat-label">题库总题数</div>
              <div class="lg-stat-value">${total}</div>
            </div>
          </div>
        </div>
      </section>

      <div class="lg-container">
        <div class="lg-card">
          <div class="lg-table-wrap">
            <table class="lg-table">
              <thead>
                <tr>
                  <th style="width:68px;text-align:center;">排名</th>
                  <th>考生</th>
                  <th style="width:110px;">已通过 (AC)</th>
                  <th style="width:180px;">题库完成度</th>
                  <th style="width:100px;">总最高分</th>
                  <th style="width:130px;">提交 / 通过率</th>
                  <th style="width:110px;">模拟赛最高</th>
                  <th style="width:150px;">最近活跃</th>
                </tr>
              </thead>
              <tbody>
                ${
                  rows.length === 0
                    ? `<tr><td colspan="8" style="text-align:center;padding:32px;color:var(--lg-muted);">暂无已注册考生，点击右上角「登录 / 注册」抢占榜首！</td></tr>`
                    : rows
                        .map((r) => {
                          const rCls = r.rank <= 3 ? `rank-${r.rank}` : 'rank-other';
                          const pct = Math.round((r.solvedCount / total) * 100);
                          const isMe = meId && r.userId === meId;
                          return `
                            <tr class="${isMe ? 'rank-row-me' : ''}">
                              <td style="text-align:center;"><span class="rank-badge ${rCls}">${r.rank}</span></td>
                              <td>
                                <strong>${escHtml(r.nickname)}</strong>
                                <span style="font-size:12px;color:var(--lg-muted);margin-left:4px;">@${escHtml(r.username)}</span>
                                ${isMe ? '<span class="tag-chip fsu" style="margin-left:6px;">我</span>' : ''}
                              </td>
                              <td style="font-family:var(--font-mono);font-weight:800;color:var(--verdict-ac);font-size:15px;">${r.solvedCount}</td>
                              <td>
                                <div style="display:flex;align-items:center;gap:8px;">
                                  <div class="ac-bar-track" style="flex:1;"><div class="ac-bar-fill ${pct === 100 ? 'full' : ''}" style="width:${pct}%;"></div></div>
                                  <span style="font-family:var(--font-mono);font-size:12px;color:var(--lg-muted);">${pct}%</span>
                                </div>
                              </td>
                              <td style="font-family:var(--font-mono);font-weight:700;">${r.totalBestScore}</td>
                              <td style="font-family:var(--font-mono);font-size:12.5px;">${r.totalSubmissions} 次 (${r.acRate}%)</td>
                              <td style="font-family:var(--font-mono);font-weight:700;color:#2563eb;">${r.bestMockScore > 0 ? r.bestMockScore : '—'}</td>
                              <td style="font-size:12px;color:var(--lg-muted);">${formatTime(r.lastActiveAt)}</td>
                            </tr>`;
                        })
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== View 5: Training Lists (题单) ====================
  async function renderTrainingLists() {
    const lists = state.bootstrap.trainingLists;

    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">入门题单 · 阶段化刷题路线</h1>
            <div class="lg-banner-sub">按洛谷 B2001–B2100 知识点顺序划分为 6 个循序渐进的入门阶段，另附佛山大学复试高频核心题单</div>
          </div>
        </div>
      </section>

      <div class="lg-container">
        <div class="cards-grid-2">
          ${lists
            .map((l) => {
              const pct = l.totalCount > 0 ? Math.round((l.solvedCount / l.totalCount) * 100) : 0;
              return `
                <div class="training-card" style="border-top-color:${l.badgeColor};">
                  <div>
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                      <span style="font-family:var(--font-mono);font-size:12px;font-weight:700;color:${l.badgeColor};">${escHtml(l.code)}</span>
                      <span class="diff-badge ${diffClass(l.difficulty)}">${escHtml(l.difficulty)}</span>
                    </div>
                    <h3 style="margin:0 0 6px;font-size:17px;">${escHtml(l.title)}</h3>
                    <p style="margin:0;color:var(--lg-muted);font-size:13px;">${escHtml(l.subtitle)}</p>
                  </div>
                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:12.5px;color:#374151;">
                      <span>完成进度：<strong>${l.solvedCount} / ${l.totalCount}</strong> 题</span>
                      <strong>${pct}%</strong>
                    </div>
                    <div class="training-progress-bar">
                      <div class="training-progress-fill" style="width:${pct}%;"></div>
                    </div>
                    <div style="margin-top:12px;display:flex;gap:8px;">
                      <button class="btn btn-primary btn-sm" data-open-list="${l.id}">进入题单刷题</button>
                      <a class="btn btn-outline btn-sm" href="#/problem/${l.problemIds[0]}">从第 1 题开始 (${l.problemIds[0]})</a>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    viewRoot.querySelectorAll('[data-open-list]').forEach((btn) => {
      btn.onclick = () => {
        state.filters = { listId: btn.dataset.openList, difficulty: 'all', tag: 'all', status: 'all', q: '' };
        navigate('#/problems');
      };
    });
  }

  // ==================== View 6: FSU Timed Mock Exams (模拟赛) ====================
  async function renderContests() {
    const exams = state.bootstrap.mockExams;
    const sessions = state.bootstrap.mockSessions || [];

    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">佛山大学考研复试机试 · 限时模拟赛</h1>
            <div class="lg-banner-sub">采用 IOI 实时反馈赛制（每题 100 分，按测试点给分，取最高分计入总分），自带顶部倒计时与快速切题栏</div>
          </div>
        </div>
      </section>

      <div class="lg-container">
        <div class="cards-grid-2" style="margin-bottom:20px;">
          ${exams
            .map(
              (ex) => `
            <div class="training-card" style="border-top-color:#2563eb;">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                  <span class="tag-chip" style="margin:0;">${ex.mode} 赛制 · ${ex.durationMinutes} 分钟 · ${ex.problemIds.length} 题</span>
                  <span class="diff-badge ${diffClass(ex.difficulty)}">${escHtml(ex.difficulty)}</span>
                </div>
                <h3 style="margin:0 0 8px;font-size:16.5px;">${escHtml(ex.title)}</h3>
                <p style="margin:0 0 10px;font-size:13px;color:var(--lg-muted);">${escHtml(ex.description)}</p>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${ex.problemIds.map((pid) => `<a class="tag-chip" href="#/problem/${pid}">${pid}</a>`).join('')}
                </div>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-primary" data-start-mock="${ex.id}">开始限时模拟</button>
              </div>
            </div>`
            )
            .join('')}
        </div>

        <div class="lg-card">
          <div class="lg-card-title">历史模拟场次成绩</div>
          ${
            sessions.length === 0
              ? `<div style="text-align:center;padding:24px;color:var(--lg-muted);">暂未参加过模拟赛，点击上方任意模拟卷即可开始实战计时！</div>`
              : `<div class="lg-table-wrap">
                  <table class="lg-table">
                    <thead>
                      <tr>
                        <th>模拟卷名称</th>
                        <th>开始时间</th>
                        <th>状态</th>
                        <th>各题得分</th>
                        <th>总分</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${sessions
                        .map((s) => {
                          const tot = s.problemIds.reduce((a, pid) => a + (s.scores?.[pid]?.score || 0), 0);
                          const mx = s.problemIds.length * 100;
                          return `
                            <tr>
                              <td><strong>${escHtml(s.examTitle)}</strong></td>
                              <td style="font-size:12px;color:var(--lg-muted);">${formatTime(s.startedAt)}</td>
                              <td>${s.finishedAt ? '<span class="verdict-pill v-AC">已交卷</span>' : '<span class="verdict-pill v-WA">进行中</span>'}</td>
                              <td>
                                ${s.problemIds
                                  .map((pid) => {
                                    const sc = s.scores?.[pid]?.score || 0;
                                    return `<a href="#/problem/${pid}" class="tag-chip" style="${sc === 100 ? 'background:#eaf9e0;color:#2f8f13;border-color:#b7eb8f;' : ''}">${pid}: ${sc}</a>`;
                                  })
                                  .join('')}
                              </td>
                              <td style="font-family:var(--font-mono);font-weight:700;">${tot} / ${mx}</td>
                              <td>
                                ${
                                  !s.finishedAt
                                    ? `<button class="btn btn-outline btn-sm" data-resume-mock="${s.id}">恢复顶部计时</button>`
                                    : `<span style="font-size:12px;color:var(--lg-muted);">已完成</span>`
                                }
                              </td>
                            </tr>`;
                        })
                        .join('')}
                    </tbody>
                  </table>
                </div>`
          }
        </div>
      </div>
    `;

    viewRoot.querySelectorAll('[data-start-mock]').forEach((btn) => {
      btn.onclick = async () => {
        if (!state.bootstrap?.currentUser) {
          openAuthModal('register', () => btn.click());
          showToast('请先登录或注册账号后再开始个人限时模拟赛', 'err');
          return;
        }
        try {
          const { session } = await api(`/api/mocks/${btn.dataset.startMock}/start`, { method: 'POST' });
          state.activeMockSession = session;
          localStorage.setItem('fsu_oj_active_mock', JSON.stringify(session));
          await refreshBootstrap();
          showToast(`模拟赛已开始！共 ${session.problemIds.length} 题，祝你顺利 AC！`);
          navigate(`#/problem/${session.problemIds[0]}`);
        } catch (err) {
          showToast(err.message, 'err');
        }
      };
    });

    viewRoot.querySelectorAll('[data-resume-mock]').forEach((btn) => {
      btn.onclick = () => {
        const s = sessions.find((x) => x.id === btn.dataset.resumeMock);
        if (s) {
          state.activeMockSession = s;
          localStorage.setItem('fsu_oj_active_mock', JSON.stringify(s));
          renderMockBanner();
          navigate(`#/problem/${s.problemIds[0]}`);
        }
      };
    });
  }

  // ==================== View 7: Luogu Online IDE ====================
  function renderOnlineIde() {
    const langs = state.bootstrap.languages;
    const langObj = getLangObj(state.preferredLang);
    const saved = localStorage.getItem(`fsu_oj_ide_${langObj.id}`) || langObj.template;

    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">洛谷风格在线 IDE</h1>
            <div class="lg-banner-sub">自由编写、编译并运行 C / C++14 / C++17 / C++20 (O2) / Python 3 / JavaScript 代码，即时查看输出、耗时与内存</div>
          </div>
        </div>
      </section>

      <div class="lg-container wide">
        <div class="prob-layout-split">
          <div class="lg-card">
            <div class="editor-toolbar">
              <div class="editor-toolbar-left">
                <select id="ide-lang" class="select-control">
                  ${langs
                    .map(
                      (l) =>
                        `<option value="${l.id}" ${l.id === langObj.id ? 'selected' : ''} ${!l.available ? 'disabled' : ''}>${escHtml(l.name)}${!l.available ? ' (未安装)' : ''}</option>`
                    )
                    .join('')}
                </select>
                <label class="o2-label">
                  <input type="checkbox" id="ide-o2" ${state.enableO2 ? 'checked' : ''} ${langObj.supportsO2 ? '' : 'disabled'} />
                  <span>O2 优化</span>
                </label>
              </div>
              <div class="editor-toolbar-right">
                <button class="btn btn-outline btn-sm" id="ide-reset">载入模板</button>
                <button class="btn btn-success" id="ide-run">运行代码 (Ctrl+Enter)</button>
              </div>
            </div>
            <div class="code-editor-box ${state.editorTheme === 'light' ? 'light' : ''}" style="min-height:460px;">
              <div id="ide-gutter" class="code-gutter"></div>
              <textarea id="ide-code" class="code-textarea" style="min-height:460px;" spellcheck="false">${escHtml(saved)}</textarea>
            </div>
          </div>

          <div class="lg-card">
            <div class="lg-card-title">
              <span>输入与运行结果</span>
              <span id="ide-status-meta" style="font-size:12px;font-weight:500;"></span>
            </div>
            <div style="margin-bottom:14px;">
              <div style="font-size:13px;font-weight:600;margin-bottom:6px;color:#374151;">标准输入 (stdin)</div>
              <textarea id="ide-stdin" class="selftest-area" style="min-height:150px;" placeholder="在此粘贴程序测试输入数据..."></textarea>
            </div>
            <div>
              <div style="font-size:13px;font-weight:600;margin-bottom:6px;color:#374151;">标准输出 / 错误诊断 (stdout & stderr)</div>
              <textarea id="ide-stdout" class="selftest-area" style="min-height:240px;background:#1e2430;color:#e6edf3;" readonly placeholder="运行结果将在此显示..."></textarea>
            </div>
          </div>
        </div>
      </div>
    `;

    const codeEl = document.getElementById('ide-code');
    const gutterEl = document.getElementById('ide-gutter');
    const langSel = document.getElementById('ide-lang');
    const o2El = document.getElementById('ide-o2');

    const runIde = async () => {
      const btn = document.getElementById('ide-run');
      const outEl = document.getElementById('ide-stdout');
      const metaEl = document.getElementById('ide-status-meta');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> 编译运行中...';
      outEl.value = '正在运行...';
      try {
        const { result } = await api('/api/run', {
          method: 'POST',
          body: JSON.stringify({
            language: langSel.value,
            code: codeEl.value,
            stdin: document.getElementById('ide-stdin').value,
            enableO2: o2El.checked
          })
        });
        if (result.status === 'CE') {
          outEl.value = `[编译错误 Compile Error]\n${result.compileOutput}`;
          metaEl.innerHTML = `<span class="verdict-pill v-CE">CE</span>`;
        } else {
          outEl.value =
            (result.stdout || '(无标准输出)') + (result.stderr ? `\n\n--- stderr ---\n${result.stderr}` : '');
          metaEl.innerHTML = `<span class="verdict-pill ${result.status === 'OK' ? 'v-AC' : 'v-' + result.status}">${result.status}</span> 耗时 ${result.timeMs}ms · 内存 ${formatMem(result.memoryKb)} · 退出码 ${result.exitCode}`;
        }
      } catch (err) {
        outEl.value = `执行出错：${err.message}`;
      } finally {
        btn.disabled = false;
        btn.textContent = '运行代码 (Ctrl+Enter)';
      }
    };

    const ed = attachCodeEditor(codeEl, gutterEl, runIde, runIde);
    codeEl.addEventListener('input', () => localStorage.setItem(`fsu_oj_ide_${langSel.value}`, codeEl.value));
    langSel.addEventListener('change', () => {
      const l = getLangObj(langSel.value);
      state.preferredLang = l.id;
      localStorage.setItem('fsu_oj_lang', l.id);
      o2El.disabled = !l.supportsO2;
      codeEl.value = localStorage.getItem(`fsu_oj_ide_${l.id}`) || l.template;
      ed.syncLines();
    });
    document.getElementById('ide-reset').onclick = () => {
      codeEl.value = getLangObj(langSel.value).template;
      ed.syncLines();
    };
    document.getElementById('ide-run').onclick = runIde;
  }

  // ==================== View 8: Custom Problem Importer / Manager ====================
  function renderManageProblems() {
    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">自定义题库管理与导入</h1>
            <div class="lg-banner-sub">在现有 B2001–B2100 基础上，随时录入新的佛山大学复试真题或额外洛谷题目与多组 .in/.out 测试点</div>
          </div>
        </div>
      </section>

      <div class="lg-container">
        <div class="lg-card">
          <div class="lg-card-title">录入新题目</div>
          <form id="create-prob-form" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:grid;grid-template-columns:160px 1fr 140px 140px;gap:10px;">
              <div>
                <label style="font-size:12px;font-weight:600;">题号 *</label>
                <input id="cp-id" class="input-control" style="width:100%;" placeholder="如 B2101" required />
              </div>
              <div>
                <label style="font-size:12px;font-weight:600;">题目名称 *</label>
                <input id="cp-title" class="input-control" style="width:100%;" placeholder="如 字符串统计" required />
              </div>
              <div>
                <label style="font-size:12px;font-weight:600;">难度</label>
                <select id="cp-diff" class="select-control" style="width:100%;">
                  <option value="入门">入门</option>
                  <option value="普及−">普及−</option>
                  <option value="普及/提高−">普及/提高−</option>
                </select>
              </div>
              <div>
                <label style="font-size:12px;font-weight:600;">时间限制 (ms)</label>
                <input id="cp-tl" type="number" class="input-control" style="width:100%;" value="1000" />
              </div>
            </div>

            <div>
              <label style="font-size:12px;font-weight:600;">算法标签（逗号分隔）</label>
              <input id="cp-tags" class="input-control" style="width:100%;" value="佛大高频, 自定义题目" />
            </div>

            <div>
              <label style="font-size:12px;font-weight:600;">题目描述 *</label>
              <textarea id="cp-desc" class="selftest-area" style="min-height:90px;" placeholder="支持 Markdown 与 $LaTeX$ 数学符号..." required></textarea>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div>
                <label style="font-size:12px;font-weight:600;">输入格式</label>
                <textarea id="cp-in-fmt" class="selftest-area" style="min-height:60px;" placeholder="说明输入格式..."></textarea>
              </div>
              <div>
                <label style="font-size:12px;font-weight:600;">输出格式</label>
                <textarea id="cp-out-fmt" class="selftest-area" style="min-height:60px;" placeholder="说明输出格式..."></textarea>
              </div>
            </div>

            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <label style="font-size:13px;font-weight:700;">测试点数据（第 1 组同时作为样例显示）</label>
                <button type="button" class="btn btn-outline btn-sm" id="btn-add-tc-row">+ 添加测试点</button>
              </div>
              <div id="cp-tc-rows" style="display:flex;flex-direction:column;gap:8px;"></div>
            </div>

            <div>
              <button type="submit" class="btn btn-primary">保存到本地题库</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const tcRowsEl = document.getElementById('cp-tc-rows');
    const addTcRow = (inVal = '', outVal = '') => {
      const idx = tcRowsEl.children.length + 1;
      const row = document.createElement('div');
      row.className = 'selftest-grid';
      row.innerHTML = `
        <textarea class="selftest-area tc-in" style="min-height:64px;" placeholder="测试点 #${idx} 输入 (.in)">${escHtml(inVal)}</textarea>
        <textarea class="selftest-area tc-out" style="min-height:64px;" placeholder="测试点 #${idx} 期望输出 (.out)">${escHtml(outVal)}</textarea>
      `;
      tcRowsEl.appendChild(row);
    };
    addTcRow();
    addTcRow();

    document.getElementById('btn-add-tc-row').onclick = () => addTcRow();

    document.getElementById('create-prob-form').onsubmit = async (e) => {
      e.preventDefault();
      const tcs = [];
      tcRowsEl.querySelectorAll('.selftest-grid').forEach((row) => {
        const input = row.querySelector('.tc-in').value;
        const output = row.querySelector('.tc-out').value;
        if (input.trim() || output.trim()) tcs.push({ input, output });
      });
      if (!tcs.length) {
        showToast('请至少填写一组测试点数据', 'err');
        return;
      }
      try {
        const { problem } = await api('/api/problems', {
          method: 'POST',
          body: JSON.stringify({
            id: document.getElementById('cp-id').value.trim(),
            title: document.getElementById('cp-title').value.trim(),
            difficulty: document.getElementById('cp-diff').value,
            timeLimitMs: Number(document.getElementById('cp-tl').value) || 1000,
            tags: document.getElementById('cp-tags').value.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
            description: document.getElementById('cp-desc').value,
            inputFormat: document.getElementById('cp-in-fmt').value,
            outputFormat: document.getElementById('cp-out-fmt').value,
            testCases: tcs
          })
        });
        await refreshBootstrap();
        if (submission) state.lastSubmissionCache = submission;
        showToast(`题目 ${problem.id} 已保存！`, 'ok');
        navigate(`#/problem/${problem.id}`);
      } catch (err) {
        showToast(err.message, 'err');
      }
    };
  }

  // ==================== Global Event Wiring ====================
  document.querySelectorAll('.lg-nav-item').forEach((btn) => {
    btn.onclick = () => navigate(`#/${btn.dataset.route}`);
  });
  document.getElementById('nav-logo').onclick = () => navigate('#/problems');

  document.getElementById('quick-jump-form').onsubmit = (e) => {
    e.preventDefault();
    const input = document.getElementById('quick-jump-input');
    const raw = input.value.trim().toUpperCase();
    if (!raw) return;
    const pid = /^\d{4}$/.test(raw) ? `B${raw}` : raw;
    input.value = '';
    navigate(`#/problem/${pid}`);
  };

  window.addEventListener('hashchange', route);
  initAuthModal();
  route();
})();
