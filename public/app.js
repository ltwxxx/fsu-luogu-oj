/* FSU Re-Exam OJ Frontend Application */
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
    editorFontSize: Number(localStorage.getItem('fsu_oj_fontsize')) || 14,
    splitMode: localStorage.getItem('fsu_oj_split') === 'true',
    activeMockSession: JSON.parse(localStorage.getItem('fsu_oj_active_mock') || 'null'),
    mockTimerHandle: null,
    currentProblem: null,
    pendingCodeRestore: null
  };

  const viewRoot = document.getElementById('view-root');
  const adminModule = document.currentScript.dataset.adminSrc;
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
    el.title = '点击关闭提示';
    el.innerHTML = `<span style="font-weight:800;color:${type === 'ok' ? '#8ce99a' : '#fca5a5'};">${type === 'ok' ? '✓' : '!'}</span><span>${escHtml(msg)}</span>`;
    toastContainer.appendChild(el);
    const dismiss = () => {
      if (!el.isConnected) return;
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s';
      setTimeout(() => el.remove(), 210);
    };
    el.onclick = dismiss;
    setTimeout(dismiss, 2800);
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || `请求失败 (${res.status})`), { status: res.status });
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
      SE: '评测服务异常',
      QUEUED: '等待评测',
      JUDGING: '正在评测'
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

  // ==================== Code Editor Enhancements (IME-Safe + Native Undo) ====================
  function replaceSelectionSafe(textarea, start, end, replacement, selectMode = 'end') {
    const prevVal = textarea.value;
    const expectedVal = prevVal.slice(0, start) + replacement + prevVal.slice(end);
    textarea.focus();
    textarea.setSelectionRange(start, end);
    let ok = false;
    try {
      if (replacement === '') {
        ok = document.execCommand('delete', false);
      } else {
        ok = document.execCommand('insertText', false, replacement);
      }
    } catch {
      ok = false;
    }
    // Verify the browser applied the exact edit; otherwise fall back cleanly to setRangeText
    if (!ok || textarea.value !== expectedVal) {
      textarea.value = prevVal;
      textarea.setRangeText(replacement, start, end, selectMode);
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (selectMode === 'select') {
      textarea.setSelectionRange(start, start + replacement.length);
    } else {
      const pos = start + replacement.length;
      textarea.setSelectionRange(pos, pos);
    }
  }

  function attachCodeEditor(textarea, gutter, onShortcutRun, onShortcutSubmit, opts = {}) {
    if (textarea.dataset.editorAttached === '1') {
      return { syncLines: () => {}, reportCursor: () => {} };
    }
    textarea.dataset.editorAttached = '1';
    let isComposing = false;
    let inCustomEdit = false;
    let suppressNextEnterUntil = 0;

    function syncLines() {
      const count = textarea.value.split('\n').length;
      let nums = '';
      for (let i = 1; i <= Math.max(count, 16); i++) nums += `${i}\n`;
      if (gutter.textContent !== nums) gutter.textContent = nums;
      gutter.scrollTop = textarea.scrollTop;
    }

    function reportCursor() {
      if (typeof opts.onCursorChange !== 'function') return;
      const pos = textarea.selectionStart || 0;
      const before = textarea.value.slice(0, pos);
      const line = before.split('\n').length;
      const col = pos - before.lastIndexOf('\n');
      opts.onCursorChange(line, col, textarea.value.length);
    }

    function runCustomEdit(fn) {
      inCustomEdit = true;
      try {
        fn();
      } finally {
        inCustomEdit = false;
      }
      syncLines();
      reportCursor();
    }

    textarea.addEventListener('compositionstart', () => {
      isComposing = true;
    });
    textarea.addEventListener('compositionend', () => {
      isComposing = false;
      syncLines();
      reportCursor();
    });

    textarea.addEventListener('input', () => {
      syncLines();
      reportCursor();
    });
    textarea.addEventListener('scroll', () => {
      gutter.scrollTop = textarea.scrollTop;
    });
    textarea.addEventListener('click', reportCursor);
    textarea.addEventListener('keyup', reportCursor);
    textarea.addEventListener('focus', reportCursor);

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        gutter.scrollTop = textarea.scrollTop;
      });
      ro.observe(textarea);
    }

    // Handle Enter auto-indent & '}' auto-dedent in `beforeinput` (NOT `keydown`):
    // 1. IME composition uses `insertCompositionText`, never `insertLineBreak`, so IME + Enter can never duplicate text.
    // 2. Canceling `beforeinput` prevents double newlines in WebViews / CDP / Chromium where `keydown` and `char` arrive separately.
    // 3. Plain lines without indentation or block openers pass straight through to native browser Enter.
    textarea.addEventListener('beforeinput', (e) => {
      if (inCustomEdit || isComposing || e.isComposing) return;

      if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') {
        if (Date.now() < suppressNextEnterUntil) {
          if (e.cancelable) e.preventDefault();
          return;
        }
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const val = textarea.value;
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        const beforeCursor = val.slice(lineStart, start);
        const afterChar = val[end] || '';
        const indent = beforeCursor.match(/^(\s*)/)[1];
        const trimmedBefore = beforeCursor.trimEnd();
        const openBlock = trimmedBefore.endsWith('{') || trimmedBefore.endsWith(':');

        // Plain line with no indentation and no block opener: let browser handle natively!
        if (!indent && !openBlock) return;
        if (!e.cancelable) return;

        e.preventDefault();
        runCustomEdit(() => {
          if (trimmedBefore.endsWith('{') && afterChar === '}') {
            const insert = `\n${indent}    \n${indent}`;
            replaceSelectionSafe(textarea, start, end, insert, 'end');
            const midPos = start + 1 + indent.length + 4;
            textarea.setSelectionRange(midPos, midPos);
          } else {
            const extra = openBlock ? '    ' : '';
            replaceSelectionSafe(textarea, start, end, `\n${indent}${extra}`, 'end');
          }
        });
        return;
      }

      // Smart '}' auto-dedent when closing a block on an indented blank line
      if (e.inputType === 'insertText' && e.data === '}' && e.cancelable) {
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        if (start === end) {
          const val = textarea.value;
          const lineStart = val.lastIndexOf('\n', start - 1) + 1;
          const prefix = val.slice(lineStart, start);
          if (/^ {4,}$/.test(prefix)) {
            e.preventDefault();
            runCustomEdit(() => {
              replaceSelectionSafe(textarea, start - 4, start, '}', 'end');
            });
          }
        }
      }
    });

    textarea.addEventListener('keydown', (e) => {
      // Never intercept keys during IME composition
      if (isComposing || e.isComposing || e.keyCode === 229) return;

      // Ctrl/Cmd + S: save draft cleanly without triggering browser "Save Page"
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (typeof opts.onSaveShortcut === 'function') opts.onSaveShortcut();
        return;
      }

      // Ctrl/Cmd + Enter (Run) / Ctrl/Cmd + Shift + Enter (Submit)
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        suppressNextEnterUntil = Date.now() + 120;
        if (e.shiftKey && onShortcutSubmit) onShortcutSubmit();
        else if (onShortcutRun) onShortcutRun();
        return;
      }

      // Tab / Shift+Tab indentation (preserves native Undo stack)
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const val = textarea.value;
        runCustomEdit(() => {
          if (start === end && !e.shiftKey) {
            replaceSelectionSafe(textarea, start, end, '    ', 'end');
          } else {
            const lineStart = val.lastIndexOf('\n', start - 1) + 1;
            const block = val.slice(lineStart, end);
            const replaced = e.shiftKey
              ? block.replace(/^ {1,4}/gm, '')
              : block.replace(/^/gm, '    ');
            if (replaced !== block) {
              replaceSelectionSafe(textarea, lineStart, end, replaced, start === end ? 'end' : 'select');
            }
          }
        });
        return;
      }

      // Smart Backspace: delete a full 4-space indent level when at leading indentation
      if (e.key === 'Backspace' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        if (start === end && start >= 4) {
          const val = textarea.value;
          const lineStart = val.lastIndexOf('\n', start - 1) + 1;
          const prefix = val.slice(lineStart, start);
          if (/^ +$/.test(prefix) && prefix.length >= 4 && prefix.length % 4 === 0) {
            e.preventDefault();
            runCustomEdit(() => {
              replaceSelectionSafe(textarea, start - 4, start, '', 'end');
            });
          }
        }
      }
    });

    syncLines();
    reportCursor();
    return { syncLines, reportCursor };
  }

  function applyEditorFontSize(boxEl, size) {
    const clamped = [13, 14, 16].includes(Number(size)) ? Number(size) : 14;
    state.editorFontSize = clamped;
    localStorage.setItem('fsu_oj_fontsize', String(clamped));
    if (boxEl) boxEl.style.fontSize = `${clamped}px`;
  }

  function getLangObj(id) {
    return (state.bootstrap?.languages || []).find((l) => l.id === id) || state.bootstrap?.languages?.[0];
  }

  function acmMetaFor(langId) {
    const map = {
      cpp14: {
        tip: '自行编写完整 C++14 程序（含 #include 头文件与 int main()），从标准输入 stdin 读入并输出到 stdout',
        placeholder: '// ACM 模式：请从零编写完整 C++14 程序（含头文件、int main() 与标准输入输出 cin/scanf、cout/printf）'
      },
      cpp17: {
        tip: '自行编写完整 C++17 程序（含 #include 头文件与 int main()），从标准输入 stdin 读入并输出到 stdout',
        placeholder: '// ACM 模式：请从零编写完整 C++17 程序（含头文件、int main() 与标准输入输出 cin/scanf、cout/printf）'
      },
      cpp20: {
        tip: '自行编写完整 C++20 程序（含 #include 头文件与 int main()），从标准输入 stdin 读入并输出到 stdout',
        placeholder: '// ACM 模式：请从零编写完整 C++20 程序（含头文件、int main() 与标准输入输出 cin/scanf、cout/printf）'
      },
      c11: {
        tip: '自行编写完整 C 程序（含 #include <stdio.h> 与 int main(void)），使用 scanf/printf 进行标准输入输出',
        placeholder: '/* ACM 模式：请从零编写完整 C 程序（含头文件、int main(void) 与 scanf/printf 标准输入输出） */'
      },
      python3: {
        tip: '自行编写完整 Python 3 程序，直接使用 input() 或 sys.stdin 读取标准输入，print() 输出结果',
        placeholder: '# ACM 模式：请从零编写完整 Python 3 程序（使用 input() / sys.stdin 读取标准输入，print() 输出结果）'
      },
      javascript: {
        tip: '自行编写完整 Node.js 程序，使用 fs.readFileSync(0, \'utf8\') 读取标准输入，console.log() 输出结果',
        placeholder: '// ACM 模式：请从零编写完整 Node.js 程序（使用 fs.readFileSync(0, \'utf8\') 读入 stdin，console.log() 输出）'
      },
      java: {
        tip: '主类名必须为 public class Main，请勿写 package 语句，使用 Scanner / BufferedReader 读写标准输入输出',
        placeholder: '// ACM 模式：请从零编写完整 Java 程序（主类名必须为 public class Main，勿写 package，读写 stdin/stdout）'
      }
    };
    return map[langId] || {
      tip: '自行编写完整可执行程序，从标准输入 stdin 读入数据并输出至 stdout',
      placeholder: '// ACM 模式：请从零编写完整程序（标准输入 stdin -> 标准输出 stdout）'
    };
  }

  function cleanAcmDraft(savedDraft, langObj) {
    if (savedDraft === null) return '';
    // Discard unmodified legacy boilerplate templates auto-saved before strict ACM blank mode
    if (langObj?.template && savedDraft.trim() === langObj.template.trim()) return '';
    return savedDraft;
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
    const regClosed =
      isReg &&
      state.bootstrap &&
      (state.bootstrap.registeredUsersCount || 0) > 0 &&
      state.bootstrap.settings?.allowRegistration === false;
    const tipEl = document.getElementById('auth-tip');
    if (tipEl) {
      tipEl.textContent = regClosed
        ? '管理员当前已关闭自助注册，请联系老师或管理员在后台为您开通账号。'
        : '提示：系统首个注册账号自动成为管理员，其余同学为考生账号，各自独立保存 AC 进度与模拟赛成绩。';
    }
  }

  function initAuthModal() {
    document.getElementById('auth-modal-close').onclick = closeAuthModal;
    document.getElementById('auth-modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'auth-modal-backdrop') closeAuthModal();
    });
    const envBackdrop = document.getElementById('env-modal-backdrop');
    const envClose = document.getElementById('env-modal-close');
    if (envClose && envBackdrop) {
      envClose.onclick = () => envBackdrop.classList.add('hidden');
      envBackdrop.addEventListener('click', (e) => {
        if (e.target.id === 'env-modal-backdrop') envBackdrop.classList.add('hidden');
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAuthModal();
        if (envBackdrop) envBackdrop.classList.add('hidden');
      }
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
      ${u.role === 'admin' ? '<a class="btn btn-primary btn-sm" href="#/admin">后台管理</a>' : ''}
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
  async function refreshBootstrap(resetProblems = false) {
    // The list is enough for search and filtering. Load statements only when opened.
    const b = await api('/api/bootstrap');
    const previous = state.bootstrap;
    if (resetProblems || previous?.currentUser?.id !== b.currentUser?.id ||
        previous?.currentUser?.role !== b.currentUser?.role ||
        previous?.settings?.allowSolutions !== b.settings?.allowSolutions) {
      state.problemCache = new Map();
    }
    state.bootstrap = b;
    document.getElementById('topbar-progress').textContent = b.currentUser
      ? `已 AC ${b.solvedCount} / ${b.totalProblems}`
      : `未登录 · 共 ${b.totalProblems} 题`;
    const avail = b.languages.filter((l) => l.available);
    const pool = b.judgePool || { maxConcurrent: 4, active: 0, queued: 0 };
    const langPill = document.getElementById('topbar-langs');
    langPill.textContent = `${pool.maxConcurrent} 路并发 · ${avail.length} 语言就绪`;
    langPill.onclick = () => {
      const modal = document.getElementById('env-modal-backdrop');
      const body = document.getElementById('env-modal-body');
      if (!modal || !body) return;
      body.innerHTML = `
        <div class="meta-list" style="margin-bottom:12px;">
          <div class="meta-row"><span class="meta-key">并发评测池</span><span class="meta-val" style="font-family:var(--font-mono);">${pool.maxConcurrent} 路并行（运行中 ${pool.active} · 排队 ${pool.queued}）</span></div>
          <div class="meta-row"><span class="meta-key">已注册用户</span><span class="meta-val" style="font-family:var(--font-mono);">${b.registeredUsersCount || 0} 人</span></div>
          <div class="meta-row"><span class="meta-key">在线题库</span><span class="meta-val" style="font-family:var(--font-mono);">${b.totalProblems} 题</span></div>
        </div>
        <div style="font-size:12.5px;font-weight:700;color:#374151;">可用编译器与运行环境</div>
        <div class="env-lang-grid">
          ${b.languages
            .map(
              (l) => `
            <div class="env-lang-item ${l.available ? 'ok' : 'bad'}">
              <div style="font-weight:700;color:${l.available ? '#15803d' : '#b91c1c'};">${l.available ? '✓' : '✗'} ${escHtml(l.name)}</div>
              <div style="font-size:11.5px;color:var(--lg-muted);margin-top:2px;font-family:var(--font-mono);">${escHtml(l.version || '未安装')}</div>
            </div>`
            )
            .join('')}
        </div>
      `;
      modal.classList.remove('hidden');
    };
    renderTopbarAuth();
    renderAnnouncementBar();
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

  function renderAnnouncementBar() {
    const bar = document.getElementById('site-announcement-bar');
    if (!bar) return;
    const msg = (state.bootstrap?.settings?.announcement || '').trim();
    if (!msg) {
      bar.classList.add('hidden');
      bar.textContent = '';
      return;
    }
    bar.classList.remove('hidden');
    bar.innerHTML = `<span>📢 平台公告：</span><span>${escHtml(msg)}</span>`;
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

  let pageVersion = 0;
  async function route() {
    pageVersion++;
    if (!state.bootstrap) await refreshBootstrap();
    const raw = (window.location.hash || '#/problems').replace(/^#\/?/, '');
    const [section, param] = raw.split('/');
    window.scrollTo({ top: 0, behavior: 'instant' });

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
    } else if (section === 'admin' || section === 'manage') {
      setActiveNav('admin');
      await renderAdminView();
    } else {
      setActiveNav('problems');
      await renderProblemsList();
    }
  }

  // ==================== View 1: Problem List (0ms client-side filter, IME-safe live search) ====================
  function getFilteredProblems() {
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
    return { filtered, activeList: listObj };
  }

  function renderProblemRowsHtml(list) {
    if (!list.length) {
      return `<tr><td colspan="6" style="text-align:center;padding:36px;color:var(--lg-muted);">暂无符合筛选条件的题目</td></tr>`;
    }
    return list
      .map((p) => {
        const icon =
          p.userStatus === 'AC'
            ? `<span class="status-icon status-ac" title="已通过">✓</span>`
            : p.userStatus === 'TRY'
            ? `<span class="status-icon status-try" title="已尝试，最高 ${p.bestScore} 分">−</span>`
            : `<span class="status-icon status-none" title="未尝试">·</span>`;
        const rate = p.submissionsCount > 0 ? Math.round((p.acceptedCount / p.submissionsCount) * 100) : 0;
        const isFsu = p.tags.includes('佛大高频');
        const tagHtml = state.showTagsInList
          ? p.tags
              .map((t) => `<span class="tag-chip ${t === '佛大高频' ? 'fsu' : ''}" data-pick-tag="${escHtml(t)}">${escHtml(t)}</span>`)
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
      .join('');
  }

  async function renderProblemsList() {
    const b = state.bootstrap;
    const f = state.filters;
    const { filtered, activeList } = getFilteredProblems();
    state.problems = filtered;

    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">题目列表</h1>
            <div class="lg-banner-sub" id="prob-list-subtitle">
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
            <input id="prob-search" class="input-control" style="width:280px;" placeholder="搜索题号、题目名称或算法标签..." value="${escHtml(f.q)}" />
            <select id="prob-tag-select" class="select-control">
              <option value="all">全部算法标签</option>
              ${b.tags
                .map((t) => `<option value="${escHtml(t.name)}" ${f.tag === t.name ? 'selected' : ''}>${escHtml(t.name)} (${t.count})</option>`)
                .join('')}
            </select>
            <button id="btn-reset-filters" class="btn btn-outline btn-sm">重置筛选</button>
            <span style="margin-left:auto;color:var(--lg-muted);font-size:12px;">共找到 <strong id="prob-count">${state.problems.length}</strong> 道题目</span>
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
              <tbody id="prob-tbody">${renderProblemRowsHtml(state.problems)}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    const bindTagChips = () => {
      viewRoot.querySelectorAll('[data-pick-tag]').forEach((chip) => {
        chip.onclick = () => {
          state.filters.tag = chip.dataset.pickTag;
          const tagSel = document.getElementById('prob-tag-select');
          if (tagSel) tagSel.value = state.filters.tag;
          updateProblemRowsOnly();
        };
      });
    };

    const updateProblemRowsOnly = () => {
      const { filtered: nextList, activeList: nextActive } = getFilteredProblems();
      state.problems = nextList;
      const tbody = document.getElementById('prob-tbody');
      const countEl = document.getElementById('prob-count');
      const subEl = document.getElementById('prob-list-subtitle');
      if (tbody) tbody.innerHTML = renderProblemRowsHtml(nextList);
      if (countEl) countEl.textContent = String(nextList.length);
      if (subEl) {
        subEl.textContent = nextActive
          ? `当前题单：${nextActive.title} — ${nextActive.subtitle}`
          : '佛山大学考研复试机试专项训练 · 完整收录 B2001–B2100 共 100 道入门经典题，每题配备 10 组真实测试点';
      }
      viewRoot.querySelectorAll('[data-list]').forEach((el) => el.classList.toggle('active', el.dataset.list === state.filters.listId));
      viewRoot.querySelectorAll('[data-diff]').forEach((el) => el.classList.toggle('active', el.dataset.diff === state.filters.difficulty));
      viewRoot.querySelectorAll('[data-status]').forEach((el) => el.classList.toggle('active', el.dataset.status === state.filters.status));
      bindTagChips();
    };

    bindTagChips();

    viewRoot.querySelectorAll('[data-list]').forEach((btn) => {
      btn.onclick = () => {
        state.filters.listId = btn.dataset.list;
        updateProblemRowsOnly();
      };
    });
    viewRoot.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.onclick = () => {
        state.filters.difficulty = btn.dataset.diff;
        updateProblemRowsOnly();
      };
    });
    viewRoot.querySelectorAll('[data-status]').forEach((btn) => {
      btn.onclick = () => {
        state.filters.status = btn.dataset.status;
        updateProblemRowsOnly();
      };
    });

    const searchInput = document.getElementById('prob-search');
    let searchComposing = false;
    searchInput.addEventListener('compositionstart', () => { searchComposing = true; });
    searchInput.addEventListener('compositionend', () => {
      searchComposing = false;
      state.filters.q = searchInput.value;
      updateProblemRowsOnly();
    });
    searchInput.addEventListener('input', () => {
      if (searchComposing) return;
      state.filters.q = searchInput.value;
      updateProblemRowsOnly();
    });

    document.getElementById('prob-tag-select').addEventListener('change', (e) => {
      state.filters.tag = e.target.value;
      updateProblemRowsOnly();
    });

    document.getElementById('btn-reset-filters').onclick = () => {
      state.filters = { listId: 'all', difficulty: 'all', tag: 'all', status: 'all', q: '' };
      searchInput.value = '';
      document.getElementById('prob-tag-select').value = 'all';
      updateProblemRowsOnly();
    };

    document.getElementById('toggle-list-tags').addEventListener('change', (e) => {
      state.showTagsInList = e.target.checked;
      updateProblemRowsOnly();
    });
  }

  // ==================== View 2: Problem Detail & Coding ====================
  async function renderProblemDetail(pid) {
    const version = pageVersion;
    const cache = state.problemCache;
    let p = cache.get(pid);
    if (!p) {
      viewRoot.innerHTML = '<div class="lg-container"><div class="lg-card" role="status">正在加载题目…</div></div>';
      try {
        const data = await api(`/api/problems/${encodeURIComponent(pid)}`);
        if (version !== pageVersion || cache !== state.problemCache) return;
        p = data.problem;
        cache.set(pid, p);
      } catch (err) {
        if (version !== pageVersion || cache !== state.problemCache) return;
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
    const acmInfo = acmMetaFor(langObj.id);
    let initialCode = '';
    if (state.pendingCodeRestore && state.pendingCodeRestore.problemId === p.id) {
      initialCode = state.pendingCodeRestore.code;
      state.enableO2 = Boolean(state.pendingCodeRestore.enableO2);
      state.pendingCodeRestore = null;
    } else {
      const savedDraft = localStorage.getItem(draftKey(p.id, langObj.id));
      initialCode = cleanAcmDraft(savedDraft, langObj);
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
          <span class="acm-mode-badge" title="严格 ACM 编程格式：自行编写完整输入输出程序">ACM 模式</span>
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
            <span>O2 优化</span>
          </label>
        </div>
        <div class="editor-toolbar-right">
          <button class="btn btn-outline btn-sm" id="btn-clear-code">清空代码</button>
          <button class="btn btn-outline btn-sm" id="btn-toggle-theme">${state.editorTheme === 'dark' ? '浅色编辑器' : '深色编辑器'}</button>
          <button class="btn btn-outline btn-sm" id="btn-run-selftest">自测运行</button>
          <button class="btn btn-primary" id="btn-submit-code">提交答案</button>
        </div>
      </div>

      <div class="acm-mode-strip" id="acm-mode-tip">${escHtml(acmInfo.tip)}</div>

      <div id="code-editor-box" class="code-editor-box ${state.editorTheme === 'light' ? 'light' : ''}" style="font-size:${state.editorFontSize}px;">
        <div id="code-gutter" class="code-gutter"></div>
        <textarea id="code-textarea" class="code-textarea" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" placeholder="${escHtml(acmInfo.placeholder)}">${escHtml(initialCode)}</textarea>
      </div>
      <div class="editor-statusbar">
        <span>快捷键：<code>Ctrl/Cmd+Enter</code> 自测 · <code>Ctrl/Cmd+Shift+Enter</code> 提交 · <code>Ctrl/Cmd+S</code> 保存 · 支持 <code>Ctrl/Cmd+Z</code> 撤销</span>
        <div class="editor-status-right">
          <span id="code-cursor-pos">行 1, 列 1</span>
          <span id="code-char-count">${initialCode.length} 字符</span>
          <div class="fontsize-group" title="调整编辑器字号">
            ${[13, 14, 16].map((sz) => `<button type="button" class="fontsize-btn ${state.editorFontSize === sz ? 'active' : ''}" data-ed-font="${sz}">${sz}px</button>`).join('')}
          </div>
        </div>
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

    const solutionHtml =
      p.solution === null
        ? `<div style="text-align:center;padding:30px 18px;">
            <div style="font-size:28px;margin-bottom:8px;">🔒</div>
            <div style="font-weight:700;margin-bottom:6px;">管理员已开启考试防剧透模式</div>
            <div style="font-size:13px;color:var(--lg-muted);">当前暂不向考生展示参考题解与标程，请独立完成作答。</div>
          </div>`
        : `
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
          <button class="btn btn-outline" id="side-toggle-split">${state.splitMode ? '切换到经典布局' : '切换到分屏模式'}</button>
          <button class="btn btn-outline" id="side-view-records">查看本题提交记录</button>
          <button class="btn btn-outline" id="side-view-solution">查看参考题解</button>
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
              ${p.userStatus === 'AC' ? '<span class="verdict-pill v-AC" style="font-size:12px;">✓ 已通过</span>' : ''}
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
      if (!textarea.value.trim()) {
        showToast('请先编写代码再运行自测', 'err');
        textarea.focus();
        return;
      }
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
      if (!textarea.value.trim()) {
        showToast('请先编写代码再提交答案', 'err');
        textarea.focus();
        return;
      }
      if (!state.bootstrap?.currentUser) {
        openAuthModal('register', () => doSubmit());
        showToast('请先注册或登录账号，即可提交并独立保存你的 AC 进度', 'err');
        return;
      }
      const btn = document.getElementById('btn-submit-code');
      if (!btn || btn.disabled) return;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> 正在提交…';
      const session = state.activeMockSession;
      try {
        const receipt = await api('/api/submit?async=1', {
          method: 'POST',
          body: JSON.stringify({
            problemId: p.id,
            language: langSel.value,
            code: textarea.value,
            enableO2: o2Check.checked,
            mockSessionId: session?.problemIds.includes(p.id) && !session.finishedAt ? session.id : null
          })
        });
        const recordId = receipt.recordId || receipt.submission?.id;
        if (!recordId) throw new Error('未取得记录号，请先检查评测记录');
        if (btn.isConnected) navigate(`#/record/${recordId}`);
        else showToast(`已收到提交 #${recordId}，可在评测记录中查看进度`);
      } catch (err) {
        showToast(err.message, 'err');
      } finally {
        btn.disabled = false;
        btn.textContent = '提交答案';
      }
    }

    const cursorPosEl = document.getElementById('code-cursor-pos');
    const editorApi = attachCodeEditor(textarea, gutter, () => doSelfTest(), () => doSubmit(), {
      onCursorChange: (line, col, len) => {
        if (cursorPosEl) cursorPosEl.textContent = `行 ${line}, 列 ${col}`;
        if (charCount) charCount.textContent = `${len} 字符`;
      },
      onSaveShortcut: () => {
        saveDraft();
        showToast('代码草稿已保存到本地', 'ok');
      }
    });

    viewRoot.querySelectorAll('[data-ed-font]').forEach((btn) => {
      btn.onclick = () => {
        applyEditorFontSize(editorBox, Number(btn.dataset.edFont));
        viewRoot.querySelectorAll('[data-ed-font]').forEach((b) => b.classList.toggle('active', b === btn));
      };
    });

    langSel.addEventListener('change', () => {
      const nextLang = getLangObj(langSel.value);
      const nextAcm = acmMetaFor(nextLang.id);
      state.preferredLang = nextLang.id;
      localStorage.setItem('fsu_oj_lang', nextLang.id);
      o2Check.disabled = !nextLang.supportsO2;
      o2Wrap.style.opacity = nextLang.supportsO2 ? '1' : '0.45';
      const saved = localStorage.getItem(draftKey(p.id, nextLang.id));
      textarea.value = cleanAcmDraft(saved, nextLang);
      textarea.placeholder = nextAcm.placeholder;
      const tipEl = document.getElementById('acm-mode-tip');
      if (tipEl) tipEl.textContent = nextAcm.tip;
      editorApi.syncLines();
      editorApi.reportCursor();
      charCount.textContent = `${textarea.value.length} 字符`;
    });

    o2Check.addEventListener('change', () => {
      state.enableO2 = o2Check.checked;
      localStorage.setItem('fsu_oj_o2', String(state.enableO2));
    });

    document.getElementById('btn-clear-code').onclick = () => {
      if (textarea.value.trim() && !confirm('确定要清空当前代码从零重写吗？')) return;
      textarea.value = '';
      localStorage.removeItem(draftKey(p.id, langSel.value));
      editorApi.syncLines();
      editorApi.reportCursor();
      charCount.textContent = '0 字符';
      textarea.focus();
      showToast('已清空代码编辑区');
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
        document.getElementById('selftest-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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

  // ==================== View 3: Record Detail (Colored Test Case Grid!) ====================
  function pending(status) {
    return status === 'JUDGING' || status === 'QUEUED';
  }

  async function waitForResult(sub, version) {
    const url = '/api/submissions/' + encodeURIComponent(sub.id);
    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner"><div>
          <h1 class="lg-banner-title">评测进度 <span>#${escHtml(sub.id)}</span></h1>
          <div class="lg-banner-sub">${escHtml(sub.problemId)} ${escHtml(sub.problemTitle)} · ${escHtml(sub.languageName)}</div>
          <div class="lg-banner-actions">
            <a class="btn btn-ghost-light" href="#/problem/${escHtml(sub.problemId)}">返回题目</a>
            <a class="btn btn-ghost-light" href="#/records">全部评测记录</a>
          </div>
        </div></div>
      </section>
      <div class="lg-container">
        <div class="lg-card judge-progress">
          <div class="lg-card-title" role="status" id="judge-stage"></div>
          <progress aria-label="评测进度"></progress>
          <p>代码已保存。离开页面不会中断评测，可随时从评测记录查看结果。</p>
        </div>
      </div>`;
    const label = viewRoot.querySelector('#judge-stage');
    const bar = viewRoot.querySelector('progress');
    let info = sub;
    let retry = false;
    while (pageVersion === version && pending(info.status)) {
      if (!info.total) bar.removeAttribute('value');
      if (retry) label.textContent = '连接中断，正在重新获取结果…';
      else if (info.position) label.textContent = `排队中，前面还有 ${info.position - 1} 份任务`;
      else if (!info.total) label.textContent = '正在编译或检查代码…';
      else {
        label.textContent = `已完成 ${info.completed} / ${info.total} 个测试点`;
        bar.max = info.total;
        bar.value = info.completed;
      }
      const delay = retry || document.hidden ? 3000 : info.position > 8 ? 1800 : 700;
      await new Promise(resolve => setTimeout(resolve, delay));
      if (pageVersion !== version) return;
      try {
        info = await api(url + '/status');
        retry = false;
      } catch (error) {
        if (error.status === 404) throw error;
        retry = true;
      }
    }
    if (pageVersion !== version) return;
    return (await api(url)).submission;
  }

  async function renderRecordDetail(recordId) {
    const version = pageVersion;
    let sub;
    try {
      sub = (await api('/api/submissions/' + encodeURIComponent(recordId))).submission;
      if (pageVersion !== version) return;
      if (pending(sub.status)) sub = await waitForResult(sub, version);
      if (!sub || pageVersion !== version) return;
      if (sub.userId === state.bootstrap.currentUser?.id) {
        await refreshBootstrap().catch(() => showToast('刷新做题进度失败，请稍后刷新页面', 'err'));
      }
      if (pageVersion !== version) return;
    } catch (err) {
      if (pageVersion === version) {
        viewRoot.innerHTML = `<div class="lg-card"><h2>${escHtml(err.message)}</h2><a href="#/records">返回评测记录</a></div>`;
      }
      return;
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
          sub.status === 'SE'
            ? '<div class="lg-card">评测服务异常，代码已保留，请联系管理员重测。</div>'
            : sub.status === 'CE'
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
                    <td><a href="#/record/${s.id}"><span class="verdict-pill v-${s.status}">${pending(s.status) ? '等待结果' : s.status}</span></a></td>
                    <td style="font-family:var(--font-mono);font-weight:700;color:${s.score === 100 ? 'var(--verdict-ac)' : s.score > 0 ? 'var(--diff-orange)' : 'var(--verdict-wa)'};">${s.score ?? '—'}</td>
                    <td><a href="#/problem/${s.problemId}"><strong>${s.problemId}</strong> ${escHtml(s.problemTitle)}</a></td>
                    <td>${escHtml(s.languageName)}${s.enableO2 ? ' <span class="tag-chip" style="margin:0;">O2</span>' : ''}</td>
                    <td style="font-family:var(--font-mono);">${pending(s.status) ? '—' : s.totalTimeMs + 'ms'}</td>
                    <td style="font-family:var(--font-mono);">${pending(s.status) ? '—' : formatMem(s.maxMemoryKb)}</td>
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
              <option value="QUEUED">等待结果</option>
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
    document.getElementById('rec-filter-pid').addEventListener('keydown', (e) => { if (!e.isComposing && e.keyCode !== 229 && e.key === 'Enter') doFilter(); });
    document.getElementById('rec-filter-user').addEventListener('keydown', (e) => { if (!e.isComposing && e.keyCode !== 229 && e.key === 'Enter') doFilter(); });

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
            <div class="lg-banner-sub">从输入输出到数组与矩阵，分 6 个阶段练习，另附佛山大学复试高频题单</div>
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

  // ==================== View 7: Online IDE ====================
  function renderOnlineIde() {
    const langs = state.bootstrap.languages;
    const langObj = getLangObj(state.preferredLang);
    const acmInfo = acmMetaFor(langObj.id);
    const savedRaw = localStorage.getItem(`fsu_oj_ide_${langObj.id}`);
    const saved = cleanAcmDraft(savedRaw, langObj);

    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">在线 IDE（ACM 标准输入输出）</h1>
            <div class="lg-banner-sub">自由编写、编译并运行 C / C++14 / C++17 / C++20 (O2) / Python 3 / JavaScript / Java 完整 ACM 程序</div>
          </div>
        </div>
      </section>

      <div class="lg-container wide">
        <div class="prob-layout-split">
          <div class="lg-card">
            <div class="editor-toolbar">
              <div class="editor-toolbar-left">
                <span class="acm-mode-badge">ACM 模式</span>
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
                <button class="btn btn-outline btn-sm" id="ide-theme">${state.editorTheme === 'dark' ? '浅色编辑器' : '深色编辑器'}</button>
                <button class="btn btn-outline btn-sm" id="ide-clear">清空代码</button>
                <button class="btn btn-success" id="ide-run">运行代码 (Ctrl+Enter)</button>
              </div>
            </div>
            <div class="acm-mode-strip" id="ide-acm-tip">${escHtml(acmInfo.tip)}</div>
            <div id="ide-editor-box" class="code-editor-box ${state.editorTheme === 'light' ? 'light' : ''}" style="min-height:460px;font-size:${state.editorFontSize}px;">
              <div id="ide-gutter" class="code-gutter"></div>
              <textarea id="ide-code" class="code-textarea" style="min-height:460px;" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" placeholder="${escHtml(acmInfo.placeholder)}">${escHtml(saved)}</textarea>
            </div>
            <div class="editor-statusbar">
              <span>快捷键：<code>Ctrl/Cmd+Enter</code> 运行 · <code>Ctrl/Cmd+S</code> 保存 · 支持 <code>Ctrl/Cmd+Z</code> 撤销</span>
              <div class="editor-status-right">
                <span id="ide-cursor-pos">行 1, 列 1</span>
                <span id="ide-char-count">${saved.length} 字符</span>
                <div class="fontsize-group" title="调整编辑器字号">
                  ${[13, 14, 16].map((sz) => `<button type="button" class="fontsize-btn ${state.editorFontSize === sz ? 'active' : ''}" data-ide-font="${sz}">${sz}px</button>`).join('')}
                </div>
              </div>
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
    const editorBox = document.getElementById('ide-editor-box');
    const langSel = document.getElementById('ide-lang');
    const o2El = document.getElementById('ide-o2');
    const cursorEl = document.getElementById('ide-cursor-pos');
    const charEl = document.getElementById('ide-char-count');

    const runIde = async () => {
      if (!codeEl.value.trim()) {
        showToast('请先编写代码再运行', 'err');
        codeEl.focus();
        return;
      }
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

    const ed = attachCodeEditor(codeEl, gutterEl, runIde, runIde, {
      onCursorChange: (line, col, len) => {
        if (cursorEl) cursorEl.textContent = `行 ${line}, 列 ${col}`;
        if (charEl) charEl.textContent = `${len} 字符`;
      },
      onSaveShortcut: () => {
        localStorage.setItem(`fsu_oj_ide_${langSel.value}`, codeEl.value);
        showToast('IDE 代码草稿已保存到本地', 'ok');
      }
    });
    codeEl.addEventListener('input', () => localStorage.setItem(`fsu_oj_ide_${langSel.value}`, codeEl.value));
    langSel.addEventListener('change', () => {
      const l = getLangObj(langSel.value);
      const nextAcm = acmMetaFor(l.id);
      state.preferredLang = l.id;
      localStorage.setItem('fsu_oj_lang', l.id);
      o2El.disabled = !l.supportsO2;
      const sv = localStorage.getItem(`fsu_oj_ide_${l.id}`);
      codeEl.value = cleanAcmDraft(sv, l);
      codeEl.placeholder = nextAcm.placeholder;
      const tipEl = document.getElementById('ide-acm-tip');
      if (tipEl) tipEl.textContent = nextAcm.tip;
      ed.syncLines();
      ed.reportCursor();
    });
    document.getElementById('ide-theme').onclick = (e) => {
      state.editorTheme = state.editorTheme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('fsu_oj_theme', state.editorTheme);
      editorBox.classList.toggle('light', state.editorTheme === 'light');
      e.target.textContent = state.editorTheme === 'dark' ? '浅色编辑器' : '深色编辑器';
    };
    viewRoot.querySelectorAll('[data-ide-font]').forEach((btn) => {
      btn.onclick = () => {
        applyEditorFontSize(editorBox, Number(btn.dataset.ideFont));
        viewRoot.querySelectorAll('[data-ide-font]').forEach((b) => b.classList.toggle('active', b === btn));
      };
    });
    document.getElementById('ide-clear').onclick = () => {
      if (codeEl.value.trim() && !confirm('确定要清空当前代码从零重写吗？')) return;
      codeEl.value = '';
      localStorage.removeItem(`fsu_oj_ide_${langSel.value}`);
      ed.syncLines();
      ed.reportCursor();
      codeEl.focus();
      showToast('已清空代码编辑区');
    };
    document.getElementById('ide-run').onclick = runIde;
  }

  // ==================== View 8: Admin Dashboard ====================
  async function renderAdminView() {
    const version = pageVersion;
    if (!window.renderAdminDashboard) {
      viewRoot.innerHTML = '<div class="lg-container"><div class="lg-card" role="status">正在加载管理后台…</div></div>';
      try {
        await import(adminModule);
      } catch (error) {
        console.error('无法加载管理后台', error);
      }
      if (version !== pageVersion) return;
    }
    if (typeof window.renderAdminDashboard === 'function') {
      window.renderAdminDashboard({
        viewRoot,
        state,
        api,
        escHtml,
        showToast,
        formatTime,
        formatMem,
        diffClass,
        navigate,
        refreshBootstrap,
        openAuthModal
      });
    } else {
      viewRoot.innerHTML = `<div class="lg-container"><div class="lg-card">管理员模块加载失败，请刷新页面重试。</div></div>`;
    }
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
