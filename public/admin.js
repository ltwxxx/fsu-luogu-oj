/* FSU Re-Exam OJ Admin Dashboard UI */
(() => {
  'use strict';

  const adminState = {
    activeTab: 'overview',
    userSearch: '',
    userRoleFilter: 'all',
    userStatusFilter: 'all',
    showCreateUser: false,
    showBatchUser: false,
    probSearch: '',
    probTypeFilter: 'all',
    probEditorMode: null, // null | 'create' | 'edit' | 'batch'
    editingProblem: null,
    subFilters: {
      username: '',
      problemId: '',
      status: 'all',
      language: 'all'
    }
  };

  function fmtUptime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (d > 0) return `${d}天 ${h}小时 ${m}分`;
    if (h > 0) return `${h}小时 ${m}分`;
    return `${m}分钟`;
  }

  function renderAdminDashboard(ctx) {
    const {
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
    } = ctx;

    const currentUser = state.bootstrap?.currentUser || null;
    const registeredCount = state.bootstrap?.registeredUsersCount || 0;

    // ---- Permission Gate ----
    if (!currentUser) {
      viewRoot.innerHTML = `
        <section class="lg-banner">
          <div class="lg-banner-inner">
            <div>
              <h1 class="lg-banner-title">管理员后台系统</h1>
              <div class="lg-banner-sub">佛山大学复试机试模拟平台 · 考生管理、题库编辑、模拟赛监控、提交审计与成绩导出</div>
            </div>
            <div class="lg-banner-actions">
              <a class="btn btn-ghost-light" href="#/problems">返回前台题库</a>
            </div>
          </div>
        </section>
        <div class="lg-container">
          <div class="lg-card admin-gate-card">
            <div class="admin-gate-icon">🔐</div>
            <h2 style="margin:0 0 8px;">需要管理员身份登录</h2>
            ${
              registeredCount === 0
                ? `<p style="color:var(--lg-muted);max-width:520px;margin:0 auto 18px;line-height:1.7;">
                    当前平台尚未创建任何账号。系统规则规定：<strong>首个注册的账号将自动获得管理员权限</strong>，可用于管理全部考生、编辑题库与开启考试模式。
                  </p>
                  <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
                    <button class="btn btn-primary" id="admin-gate-register">立即注册首个管理员账号</button>
                    <button class="btn btn-outline" id="admin-gate-login">已有账号登录</button>
                  </div>`
                : `<p style="color:var(--lg-muted);max-width:480px;margin:0 auto 18px;line-height:1.7;">
                    请使用管理员账号登录后访问后台控制台。当前平台已注册 ${registeredCount} 位用户。
                  </p>
                  <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
                    <button class="btn btn-primary" id="admin-gate-login">管理员登录</button>
                    <a class="btn btn-outline" href="#/problems">返回题库</a>
                  </div>`
            }
          </div>
        </div>
      `;
      const regBtn = document.getElementById('admin-gate-register');
      if (regBtn) regBtn.onclick = () => openAuthModal('register', () => renderAdminDashboard(ctx));
      const loginBtn = document.getElementById('admin-gate-login');
      if (loginBtn) loginBtn.onclick = () => openAuthModal('login', () => renderAdminDashboard(ctx));
      return;
    }

    if (currentUser.role !== 'admin') {
      viewRoot.innerHTML = `
        <section class="lg-banner">
          <div class="lg-banner-inner">
            <div>
              <h1 class="lg-banner-title">管理员后台系统</h1>
              <div class="lg-banner-sub">仅管理员账号可访问后台管理功能</div>
            </div>
          </div>
        </section>
        <div class="lg-container">
          <div class="lg-card admin-gate-card">
            <div class="admin-gate-icon">⛔</div>
            <h2 style="margin:0 0 8px;">无管理员访问权限 (403)</h2>
            <p style="color:var(--lg-muted);max-width:500px;margin:0 auto 18px;line-height:1.7;">
              当前登录账号为 <strong>${escHtml(currentUser.nickname)}</strong>（<code>${escHtml(currentUser.username)}</code>，角色：考生）。如需后台权限，请切换管理员账号登录或联系现有管理员授权。
            </p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
              <a class="btn btn-primary" href="#/problems">返回题库练习</a>
              <a class="btn btn-outline" href="#/ranklist">查看排行榜</a>
            </div>
          </div>
        </div>
      `;
      return;
    }

    // ---- Main Admin Layout ----
    viewRoot.innerHTML = `
      <section class="lg-banner">
        <div class="lg-banner-inner">
          <div>
            <h1 class="lg-banner-title">
              <span>管理员后台系统</span>
              <span class="diff-badge diff-red" style="font-size:12px;">Admin Console</span>
            </h1>
            <div class="lg-banner-sub">
              当前管理员：${escHtml(currentUser.nickname)} (${escHtml(currentUser.username)}) · 统一管理考生账号、题库与测试点、模拟赛场次、提交审计及平台设置
            </div>
            <div class="lg-banner-actions">
              <a class="btn btn-primary" href="/api/admin/export/scores.csv" download>导出成绩 CSV</a>
              <a class="btn btn-ghost-light" href="/api/admin/backup" download>下载数据快照 JSON</a>
              <button class="btn btn-ghost-light" id="admin-btn-refresh">刷新当前视图</button>
              <a class="btn btn-ghost-light" href="#/problems">返回前台题库</a>
            </div>
          </div>
        </div>
      </section>

      <div class="lg-container wide">
        <div class="lg-card" style="padding:12px 18px 0;">
          <div class="tabs-bar" style="margin-bottom:0;flex-wrap:wrap;">
            <button class="tab-btn ${adminState.activeTab === 'overview' ? 'active' : ''}" data-admin-tab="overview">概览与系统设置</button>
            <button class="tab-btn ${adminState.activeTab === 'users' ? 'active' : ''}" data-admin-tab="users">考生管理</button>
            <button class="tab-btn ${adminState.activeTab === 'problems' ? 'active' : ''}" data-admin-tab="problems">题库与测试点</button>
            <button class="tab-btn ${adminState.activeTab === 'mocks' ? 'active' : ''}" data-admin-tab="mocks">模拟赛管理</button>
            <button class="tab-btn ${adminState.activeTab === 'submissions' ? 'active' : ''}" data-admin-tab="submissions">提交审计与重测</button>
            <button class="tab-btn ${adminState.activeTab === 'audit' ? 'active' : ''}" data-admin-tab="audit">操作日志</button>
          </div>
        </div>

        <div id="admin-tab-body" style="margin-top:16px;">
          <div class="lg-card" style="text-align:center;padding:36px;color:var(--lg-muted);">加载后台数据中...</div>
        </div>
      </div>
    `;

    viewRoot.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.onclick = () => {
        adminState.activeTab = btn.dataset.adminTab;
        adminState.probEditorMode = null;
        adminState.editingProblem = null;
        renderAdminDashboard(ctx);
      };
    });

    document.getElementById('admin-btn-refresh').onclick = () => loadActiveTab();

    const bodyEl = document.getElementById('admin-tab-body');

    async function loadActiveTab() {
      bodyEl.innerHTML = `<div class="lg-card" style="text-align:center;padding:36px;color:var(--lg-muted);">正在拉取最新数据...</div>`;
      try {
        if (adminState.activeTab === 'overview') await renderOverviewTab();
        else if (adminState.activeTab === 'users') await renderUsersTab();
        else if (adminState.activeTab === 'problems') await renderProblemsTab();
        else if (adminState.activeTab === 'mocks') await renderMocksTab();
        else if (adminState.activeTab === 'submissions') await renderSubmissionsTab();
        else if (adminState.activeTab === 'audit') await renderAuditTab();
      } catch (err) {
        bodyEl.innerHTML = `<div class="lg-card"><div class="auth-error">加载失败：${escHtml(err.message)}</div></div>`;
      }
    }

    // ==================== Tab 1: Overview & Settings ====================
    async function renderOverviewTab() {
      const data = await api('/api/admin/overview');
      const { stats, system, settings, recentLogs } = data;
      const memUsedMb = Math.max(0, system.memTotalMb - system.memFreeMb);
      const memPct = system.memTotalMb > 0 ? Math.round((memUsedMb / system.memTotalMb) * 100) : 0;
      const verdictKeys = [
        { k: 'AC', label: 'AC 通过', color: 'var(--verdict-ac)' },
        { k: 'WA', label: 'WA 答案错误', color: 'var(--verdict-wa)' },
        { k: 'TLE', label: 'TLE 超时', color: 'var(--verdict-tle)' },
        { k: 'RE', label: 'RE 运行错误', color: 'var(--verdict-re)' },
        { k: 'CE', label: 'CE 编译错误', color: 'var(--verdict-ce)' },
        { k: 'MLE', label: 'MLE 超内存', color: 'var(--verdict-mle)' }
      ];
      const maxVerdict = Math.max(1, ...verdictKeys.map((v) => stats.verdictCounts[v.k] || 0));
      const langEntries = Object.entries(stats.langCounts || {}).sort((a, b) => b[1] - a[1]);

      bodyEl.innerHTML = `
        <div class="admin-kpi-grid">
          <div class="admin-kpi-card">
            <div class="admin-kpi-label">注册账号总数</div>
            <div class="admin-kpi-value">${stats.totalUsers}</div>
            <div class="admin-kpi-sub">管理员 ${stats.adminCount} 人 · 已禁用 ${stats.disabledUsers} 人</div>
          </div>
          <div class="admin-kpi-card">
            <div class="admin-kpi-label">在线题库规模</div>
            <div class="admin-kpi-value">${stats.totalProblems}</div>
            <div class="admin-kpi-sub">内置入门 ${stats.builtinProblems} 题 · 自定义 ${stats.customProblems} 题</div>
          </div>
          <div class="admin-kpi-card">
            <div class="admin-kpi-label">累计评测提交</div>
            <div class="admin-kpi-value">${stats.totalSubmissions}</div>
            <div class="admin-kpi-sub">全局 AC 通过率 <strong>${stats.acRate}%</strong></div>
          </div>
          <div class="admin-kpi-card">
            <div class="admin-kpi-label">限时模拟赛</div>
            <div class="admin-kpi-value">${stats.totalMockSessions}</div>
            <div class="admin-kpi-sub">${stats.mockExamsCount} 套试卷 · 当前进行中 <strong>${stats.activeMockSessions}</strong> 场</div>
          </div>
        </div>

        <div class="admin-section-grid">
          <div class="lg-card">
            <div class="lg-card-title">
              <span>全局平台设置与考试模式</span>
              <span style="font-size:12px;color:var(--lg-muted);font-weight:400;">保存后对全体考生即时生效</span>
            </div>
            <form id="admin-settings-form" style="display:flex;flex-direction:column;gap:14px;">
              <div>
                <label style="font-size:13px;font-weight:600;display:block;margin-bottom:5px;">全站顶部公告（留空则隐藏公告条）</label>
                <input id="set-announcement" class="input-control" style="width:100%;" maxlength="300" placeholder="例如：本周六 14:00 开展佛大复试第一次全真机试模拟，请提前登录！" value="${escHtml(settings.announcement || '')}" />
              </div>

              <label class="admin-switch-row">
                <div>
                  <div style="font-weight:600;font-size:13.5px;">开放考生自助注册</div>
                  <div style="font-size:12px;color:var(--lg-muted);">关闭后前台禁止自行注册，仅管理员可在“考生管理”中批量导入或新建账号</div>
                </div>
                <input type="checkbox" id="set-allow-reg" ${settings.allowRegistration ? 'checked' : ''} />
              </label>

              <label class="admin-switch-row">
                <div>
                  <div style="font-weight:600;font-size:13.5px;">允许考生查看参考题解</div>
                  <div style="font-size:12px;color:var(--lg-muted);">关闭后进入“考试防剧透模式”：接口不再向普通考生下发思路与标程（管理员仍可查看）</div>
                </div>
                <input type="checkbox" id="set-allow-sol" ${settings.allowSolutions ? 'checked' : ''} />
              </label>

              <label class="admin-switch-row">
                <div>
                  <div style="font-weight:600;font-size:13.5px;">允许考生查看他人源代码</div>
                  <div style="font-size:12px;color:var(--lg-muted);">建议在正式练习或模拟期间关闭，防止考生在评测记录页互看代码</div>
                </div>
                <input type="checkbox" id="set-allow-code" ${settings.allowViewOthersCode ? 'checked' : ''} />
              </label>

              <div style="display:flex;gap:10px;align-items:center;">
                <button type="submit" class="btn btn-primary" id="btn-save-settings">保存全局设置</button>
                <button type="button" class="btn btn-outline btn-sm" id="btn-exam-preset">一键切换为模拟考试模式</button>
                <button type="button" class="btn btn-outline btn-sm" id="btn-practice-preset">恢复日常练习模式</button>
              </div>
            </form>
          </div>

          <div class="lg-card">
            <div class="lg-card-title">
              <span>评测服务器与并发池监控</span>
              <span class="verdict-pill v-AC">在线</span>
            </div>
            <div class="meta-list">
              <div class="meta-row"><span class="meta-key">评测节点主机</span><span class="meta-val" style="font-family:var(--font-mono);">${escHtml(system.hostname)} (${escHtml(system.platform)})</span></div>
              <div class="meta-row"><span class="meta-key">CPU 核心 / 负载</span><span class="meta-val" style="font-family:var(--font-mono);">${system.cpuCores} 核 · Load ${system.loadAvg.join(' / ')}</span></div>
              <div class="meta-row"><span class="meta-key">节点内存占用</span><span class="meta-val" style="font-family:var(--font-mono);">${memUsedMb} / ${system.memTotalMb} MB (${memPct}%) · Node ${system.processRssMb} MB</span></div>
              <div class="meta-row"><span class="meta-key">并发评测池</span><span class="meta-val" style="font-family:var(--font-mono);">最大 ${system.judgePool.maxConcurrent} 路 · 运行 ${system.judgePool.active} · 排队 ${system.judgePool.queued}</span></div>
              <div class="meta-row"><span class="meta-key">服务连续运行</span><span class="meta-val">${fmtUptime(system.uptimeSeconds)}</span></div>
            </div>
            <div style="margin-top:12px;padding-top:10px;border-top:1px solid #f1f5f9;">
              <div style="font-size:12.5px;font-weight:600;color:var(--lg-muted);margin-bottom:8px;">已启用编程语言工具链</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${(system.languages || [])
                  .map(
                    (l) =>
                      `<span class="tag-chip" title="${escHtml(l.version || '')}" style="${l.available ? 'background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;' : 'background:#fef2f2;color:#b91c1c;'}">${l.available ? '✓' : '✗'} ${escHtml(l.name)}</span>`
                  )
                  .join('')}
              </div>
            </div>
          </div>
        </div>

        <div class="admin-section-grid">
          <div class="lg-card">
            <div class="lg-card-title">评测结果分布</div>
            <div style="display:flex;flex-direction:column;gap:9px;">
              ${verdictKeys
                .map((v) => {
                  const cnt = stats.verdictCounts[v.k] || 0;
                  const pct = Math.round((cnt / maxVerdict) * 100);
                  return `
                    <div style="display:grid;grid-template-columns:110px 1fr 48px;align-items:center;gap:10px;font-size:13px;">
                      <span>${v.label}</span>
                      <div class="admin-bar-track"><div class="admin-bar-fill" style="width:${pct}%;background:${v.color};"></div></div>
                      <span style="text-align:right;font-family:var(--font-mono);font-weight:600;">${cnt}</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
            ${
              langEntries.length
                ? `<div style="margin-top:14px;padding-top:12px;border-top:1px solid #f1f5f9;">
                    <div style="font-size:12.5px;font-weight:600;color:var(--lg-muted);margin-bottom:6px;">语言提交占比</div>
                    <div style="display:flex;flex-wrap:wrap;gap:6px;">
                      ${langEntries.map(([name, c]) => `<span class="tag-chip">${escHtml(name)}：${c} 次</span>`).join('')}
                    </div>
                  </div>`
                : ''
            }
          </div>

          <div class="lg-card">
            <div class="lg-card-title">
              <span>最近后台操作日志</span>
              <button class="btn btn-outline btn-sm" id="btn-goto-audit">查看全部</button>
            </div>
            ${
              recentLogs.length
                ? `<div class="table-wrap">
                    <table class="lg-table" style="font-size:12.5px;">
                      <thead><tr><th>时间</th><th>操作人</th><th>动作</th><th>详情</th></tr></thead>
                      <tbody>
                        ${recentLogs
                          .slice(0, 8)
                          .map(
                            (l) => `<tr>
                              <td style="white-space:nowrap;color:var(--lg-muted);">${escHtml(formatTime(l.createdAt))}</td>
                              <td>${escHtml(l.actorName)}</td>
                              <td><strong>${escHtml(l.action)}</strong></td>
                              <td style="word-break:break-all;color:var(--lg-muted);">${escHtml(l.detail)}</td>
                            </tr>`
                          )
                          .join('')}
                      </tbody>
                    </table>
                  </div>`
                : `<div style="padding:20px;text-align:center;color:var(--lg-muted);">暂无管理员操作记录</div>`
            }
          </div>
        </div>
      `;

      document.getElementById('btn-goto-audit').onclick = () => {
        adminState.activeTab = 'audit';
        renderAdminDashboard(ctx);
      };

      document.getElementById('btn-exam-preset').onclick = () => {
        document.getElementById('set-allow-reg').checked = false;
        document.getElementById('set-allow-sol').checked = false;
        document.getElementById('set-allow-code').checked = false;
        showToast('已填入考试模式配置（关闭注册、题解与互看代码），点击“保存全局设置”生效');
      };

      document.getElementById('btn-practice-preset').onclick = () => {
        document.getElementById('set-allow-reg').checked = true;
        document.getElementById('set-allow-sol').checked = true;
        document.getElementById('set-allow-code').checked = false;
        showToast('已填入日常练习配置（开放注册与题解），点击“保存全局设置”生效');
      };

      document.getElementById('admin-settings-form').onsubmit = async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-save-settings');
        btn.disabled = true;
        try {
          await api('/api/admin/settings', {
            method: 'PUT',
            body: JSON.stringify({
              announcement: document.getElementById('set-announcement').value,
              allowRegistration: document.getElementById('set-allow-reg').checked,
              allowSolutions: document.getElementById('set-allow-sol').checked,
              allowViewOthersCode: document.getElementById('set-allow-code').checked
            })
          });
          state.problemCache.clear();
          await refreshBootstrap(true);
          showToast('全局设置已保存并立即生效', 'ok');
          await renderOverviewTab();
        } catch (err) {
          showToast(err.message, 'err');
        } finally {
          btn.disabled = false;
        }
      };
    }

    // ==================== Tab 2: Users Management ====================
    async function renderUsersTab() {
      const { users } = await api('/api/admin/users');
      const q = adminState.userSearch.trim().toLowerCase();
      let filtered = users;
      if (q) {
        filtered = filtered.filter(
          (u) => u.username.toLowerCase().includes(q) || (u.nickname || '').toLowerCase().includes(q)
        );
      }
      if (adminState.userRoleFilter !== 'all') {
        filtered = filtered.filter((u) => u.role === adminState.userRoleFilter);
      }
      if (adminState.userStatusFilter === 'active') filtered = filtered.filter((u) => !u.disabled);
      if (adminState.userStatusFilter === 'disabled') filtered = filtered.filter((u) => u.disabled);

      bodyEl.innerHTML = `
        <div class="lg-card">
          <div class="lg-card-title">
            <span>考生与管理员账号列表（共 ${users.length} 人，当前筛选 ${filtered.length} 人）</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" id="btn-toggle-create-user">${adminState.showCreateUser ? '收起新建表单' : '+ 新建账号'}</button>
              <button class="btn btn-outline btn-sm" id="btn-toggle-batch-user">${adminState.showBatchUser ? '收起批量导入' : '+ 批量导入考生'}</button>
              <a class="btn btn-outline btn-sm" href="/api/admin/export/scores.csv" download>导出成绩 CSV</a>
            </div>
          </div>

          ${
            adminState.showCreateUser
              ? `<form id="admin-create-user-form" class="admin-subpanel">
                  <div style="font-weight:700;margin-bottom:10px;">新建单个账号</div>
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
                    <input id="nu-username" class="input-control" placeholder="用户名 / 邮箱（2-64位）*" required />
                    <input id="nu-nickname" class="input-control" placeholder="显示昵称（选填）" />
                    <input id="nu-password" class="input-control" placeholder="初始密码（至少4位）*" required />
                    <select id="nu-role" class="select-control">
                      <option value="student">考生 (student)</option>
                      <option value="admin">管理员 (admin)</option>
                    </select>
                  </div>
                  <div style="margin-top:10px;display:flex;gap:8px;">
                    <button type="submit" class="btn btn-primary btn-sm">确认创建</button>
                  </div>
                </form>`
              : ''
          }

          ${
            adminState.showBatchUser
              ? `<form id="admin-batch-user-form" class="admin-subpanel">
                  <div style="font-weight:700;margin-bottom:6px;">批量导入考生账号（每行一位考生）</div>
                  <div style="font-size:12px;color:var(--lg-muted);margin-bottom:8px;">
                    格式：<code>用户名,昵称,初始密码</code>（支持英文/中文逗号或制表符分隔；若省略初始密码，将自动采用下方默认密码）
                  </div>
                  <div style="display:flex;gap:10px;align-items:center;margin-bottom:8px;flex-wrap:wrap;">
                    <label style="font-size:12.5px;font-weight:600;">默认初始密码：</label>
                    <input id="bu-default-pwd" class="input-control" style="width:180px;" value="fsu2026" />
                  </div>
                  <textarea id="bu-lines" class="selftest-area" style="min-height:110px;" placeholder="202601,张三,fsu2026&#10;202602,李四,fsu2026&#10;202603,王五"></textarea>
                  <div style="margin-top:10px;display:flex;gap:8px;align-items:center;">
                    <button type="submit" class="btn btn-primary btn-sm">开始批量创建</button>
                    <span id="bu-result-msg" style="font-size:12.5px;color:var(--lg-muted);"></span>
                  </div>
                </form>`
              : ''
          }

          <div class="filter-bar" style="margin-bottom:12px;">
            <input id="u-search" class="input-control" style="min-width:220px;" placeholder="搜索用户名或昵称..." value="${escHtml(adminState.userSearch)}" />
            <select id="u-role" class="select-control">
              <option value="all" ${adminState.userRoleFilter === 'all' ? 'selected' : ''}>全部角色</option>
              <option value="student" ${adminState.userRoleFilter === 'student' ? 'selected' : ''}>仅考生</option>
              <option value="admin" ${adminState.userRoleFilter === 'admin' ? 'selected' : ''}>仅管理员</option>
            </select>
            <select id="u-status" class="select-control">
              <option value="all" ${adminState.userStatusFilter === 'all' ? 'selected' : ''}>全部状态</option>
              <option value="active" ${adminState.userStatusFilter === 'active' ? 'selected' : ''}>仅正常</option>
              <option value="disabled" ${adminState.userStatusFilter === 'disabled' ? 'selected' : ''}>仅已禁用</option>
            </select>
            <button class="btn btn-outline btn-sm" id="u-filter-go">筛选</button>
          </div>

          <div class="table-wrap">
            <table class="lg-table">
              <thead>
                <tr>
                  <th>账号 / 昵称</th>
                  <th>角色</th>
                  <th>状态</th>
                  <th>通过题数</th>
                  <th>累计最高分</th>
                  <th>提交 / 通过率</th>
                  <th>模拟赛最高</th>
                  <th>最近活跃</th>
                  <th style="min-width:260px;">管理操作</th>
                </tr>
              </thead>
              <tbody>
                ${
                  filtered.length
                    ? filtered
                        .map((u) => {
                          const isSelf = u.id === currentUser.id;
                          return `
                            <tr class="${isSelf ? 'rank-row-me' : ''}">
                              <td>
                                <strong>${escHtml(u.nickname)}</strong>
                                <div style="font-size:12px;color:var(--lg-muted);font-family:var(--font-mono);">${escHtml(u.username)}${isSelf ? ' (我)' : ''}</div>
                              </td>
                              <td>${u.role === 'admin' ? '<span class="role-tag">管理员</span>' : '<span class="tag-chip">考生</span>'}</td>
                              <td>${u.disabled ? '<span class="badge-disabled">已禁用</span>' : '<span class="verdict-pill v-AC">正常</span>'}</td>
                              <td style="font-family:var(--font-mono);font-weight:700;">${u.solvedCount}</td>
                              <td style="font-family:var(--font-mono);">${u.totalBestScore}</td>
                              <td style="font-family:var(--font-mono);">${u.totalSubmissions} (${u.acRate}%)</td>
                              <td style="font-family:var(--font-mono);">${u.bestMockScore}</td>
                              <td style="font-size:12px;color:var(--lg-muted);white-space:nowrap;">${escHtml(formatTime(u.lastActiveAt))}</td>
                              <td>
                                <div style="display:flex;gap:5px;flex-wrap:wrap;">
                                  <button class="btn btn-outline btn-sm" data-u-role="${u.id}" data-next-role="${u.role === 'admin' ? 'student' : 'admin'}">${u.role === 'admin' ? '降为考生' : '设为管理员'}</button>
                                  <button class="btn btn-outline btn-sm" data-u-disable="${u.id}" data-next-dis="${u.disabled ? '0' : '1'}" ${isSelf ? 'disabled' : ''}>${u.disabled ? '启用' : '禁用'}</button>
                                  <button class="btn btn-outline btn-sm" data-u-pwd="${u.id}" data-u-name="${escHtml(u.username)}">改密码</button>
                                  <button class="btn btn-outline btn-sm" data-u-reset="${u.id}" data-u-name="${escHtml(u.username)}">清进度</button>
                                  <button class="btn btn-danger btn-sm" data-u-del="${u.id}" data-u-name="${escHtml(u.username)}" ${isSelf ? 'disabled' : ''}>删除</button>
                                </div>
                              </td>
                            </tr>
                          `;
                        })
                        .join('')
                    : `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--lg-muted);">无匹配的账号记录</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('btn-toggle-create-user').onclick = () => {
        adminState.showCreateUser = !adminState.showCreateUser;
        if (adminState.showCreateUser) adminState.showBatchUser = false;
        renderUsersTab();
      };
      document.getElementById('btn-toggle-batch-user').onclick = () => {
        adminState.showBatchUser = !adminState.showBatchUser;
        if (adminState.showBatchUser) adminState.showCreateUser = false;
        renderUsersTab();
      };

      const applyUserFilter = () => {
        adminState.userSearch = document.getElementById('u-search').value;
        adminState.userRoleFilter = document.getElementById('u-role').value;
        adminState.userStatusFilter = document.getElementById('u-status').value;
        renderUsersTab();
      };
      document.getElementById('u-filter-go').onclick = applyUserFilter;
      document.getElementById('u-search').addEventListener('keydown', (e) => {
        if (!e.isComposing && e.keyCode !== 229 && e.key === 'Enter') applyUserFilter();
      });

      const createForm = document.getElementById('admin-create-user-form');
      if (createForm) {
        createForm.onsubmit = async (e) => {
          e.preventDefault();
          try {
            const { user } = await api('/api/admin/users', {
              method: 'POST',
              body: JSON.stringify({
                username: document.getElementById('nu-username').value.trim(),
                nickname: document.getElementById('nu-nickname').value.trim(),
                password: document.getElementById('nu-password').value,
                role: document.getElementById('nu-role').value
              })
            });
            showToast(`已创建账号 ${user.username}`, 'ok');
            adminState.showCreateUser = false;
            await refreshBootstrap();
            await renderUsersTab();
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      }

      const batchForm = document.getElementById('admin-batch-user-form');
      if (batchForm) {
        batchForm.onsubmit = async (e) => {
          e.preventDefault();
          const defPwd = document.getElementById('bu-default-pwd').value || 'fsu2026';
          const raw = document.getElementById('bu-lines').value;
          const rows = raw
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => {
              const parts = line.split(/[,，\t]+/).map((p) => p.trim());
              return {
                username: parts[0] || '',
                nickname: parts[1] || parts[0] || '',
                password: parts[2] || defPwd,
                role: 'student'
              };
            });
          if (!rows.length) {
            showToast('请至少输入一行考生数据', 'err');
            return;
          }
          try {
            const res = await api('/api/admin/users', {
              method: 'POST',
              body: JSON.stringify({ users: rows })
            });
            const errNote = res.errors.length
              ? `；失败 ${res.errors.length} 人（${res.errors.slice(0, 3).map((x) => `${x.username}: ${x.error}`).join('；')}）`
              : '';
            showToast(`批量导入完成：成功 ${res.created.length} 人${errNote}`, res.errors.length ? 'err' : 'ok');
            await refreshBootstrap();
            await renderUsersTab();
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      }

      bodyEl.querySelectorAll('[data-u-role]').forEach((btn) => {
        btn.onclick = async () => {
          const nextRole = btn.dataset.nextRole;
          if (!confirm(`确认将该账号角色调整为「${nextRole === 'admin' ? '管理员' : '考生'}」吗？`)) return;
          try {
            await api(`/api/admin/users/${btn.dataset.uRole}`, {
              method: 'PATCH',
              body: JSON.stringify({ role: nextRole })
            });
            showToast('账号角色已更新', 'ok');
            await refreshBootstrap();
            await renderUsersTab();
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      });

      bodyEl.querySelectorAll('[data-u-disable]').forEach((btn) => {
        btn.onclick = async () => {
          const disabled = btn.dataset.nextDis === '1';
          if (!confirm(`确认${disabled ? '禁用' : '重新启用'}该账号吗？`)) return;
          try {
            await api(`/api/admin/users/${btn.dataset.uDisable}`, {
              method: 'PATCH',
              body: JSON.stringify({ disabled })
            });
            showToast(disabled ? '账号已禁用' : '账号已启用', 'ok');
            await renderUsersTab();
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      });

      bodyEl.querySelectorAll('[data-u-pwd]').forEach((btn) => {
        btn.onclick = async () => {
          const pwd = prompt(`请输入账号「${btn.dataset.uName}」的新密码（至少 4 位）：`);
          if (pwd === null) return;
          try {
            await api(`/api/admin/users/${btn.dataset.uPwd}/reset-password`, {
              method: 'POST',
              body: JSON.stringify({ password: pwd })
            });
            showToast(`已重置 ${btn.dataset.uName} 的密码`, 'ok');
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      });

      bodyEl.querySelectorAll('[data-u-reset]').forEach((btn) => {
        btn.onclick = async () => {
          if (!confirm(`确定要清空账号「${btn.dataset.uName}」的全部提交与模拟赛记录吗？此操作不可撤销。`)) return;
          try {
            await api(`/api/admin/users/${btn.dataset.uReset}/reset-progress`, { method: 'POST' });
            showToast(`已清空 ${btn.dataset.uName} 的做题进度`, 'ok');
            await refreshBootstrap();
            await renderUsersTab();
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      });

      bodyEl.querySelectorAll('[data-u-del]').forEach((btn) => {
        btn.onclick = async () => {
          if (!confirm(`危险操作：确认永久删除账号「${btn.dataset.uName}」及其全部提交和模拟赛记录吗？`)) return;
          try {
            await api(`/api/admin/users/${btn.dataset.uDel}`, { method: 'DELETE' });
            showToast(`已删除账号 ${btn.dataset.uName}`, 'ok');
            await refreshBootstrap();
            await renderUsersTab();
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      });
    }

    // ==================== Tab 3: Problems & Test Cases ====================
    async function renderProblemsTab() {
      const { problems } = await api('/api/admin/problems');
      const q = adminState.probSearch.trim().toLowerCase();
      let filtered = problems;
      if (q) {
        filtered = filtered.filter((p) => p.id.toLowerCase().includes(q) || p.title.toLowerCase().includes(q));
      }
      if (adminState.probTypeFilter === 'custom') filtered = filtered.filter((p) => p.isCustom);
      if (adminState.probTypeFilter === 'builtin') filtered = filtered.filter((p) => !p.isCustom);

      const editorHtml = renderProblemEditorPanel();

      bodyEl.innerHTML = `
        ${editorHtml}
        <div class="lg-card">
          <div class="lg-card-title">
            <span>题库管理（共 ${problems.length} 题，当前显示 ${filtered.length} 题）</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" id="btn-new-prob">+ 录入新题目</button>
              <button class="btn btn-outline btn-sm" id="btn-batch-prob">JSON 批量导入</button>
            </div>
          </div>

          <div class="filter-bar" style="margin-bottom:12px;">
            <input id="p-search" class="input-control" style="min-width:240px;" placeholder="搜索题号（如 B2053）或题目标题..." value="${escHtml(adminState.probSearch)}" />
            <select id="p-type" class="select-control">
              <option value="all" ${adminState.probTypeFilter === 'all' ? 'selected' : ''}>全部题目</option>
              <option value="builtin" ${adminState.probTypeFilter === 'builtin' ? 'selected' : ''}>仅内置入门题库</option>
              <option value="custom" ${adminState.probTypeFilter === 'custom' ? 'selected' : ''}>仅自定义新增题目</option>
            </select>
            <button class="btn btn-outline btn-sm" id="p-filter-go">筛选</button>
          </div>

          <div class="table-wrap">
            <table class="lg-table">
              <thead>
                <tr>
                  <th>题号</th>
                  <th>题目名称</th>
                  <th>难度</th>
                  <th>类型</th>
                  <th>测试点</th>
                  <th>时空限制</th>
                  <th>提交 / 通过</th>
                  <th style="min-width:170px;">操作</th>
                </tr>
              </thead>
              <tbody>
                ${
                  filtered.length
                    ? filtered
                        .map(
                          (p) => `
                          <tr>
                            <td style="font-family:var(--font-mono);font-weight:700;">${escHtml(p.id)}</td>
                            <td><a href="#/problem/${escHtml(p.id)}" class="prob-link">${escHtml(p.title)}</a></td>
                            <td><span class="diff-badge ${diffClass(p.difficulty)}">${escHtml(p.difficulty)}</span></td>
                            <td>${p.isCustom ? '<span class="tag-chip fsu">自定义</span>' : '<span class="tag-chip">内置</span>'}</td>
                            <td style="font-family:var(--font-mono);">${p.testCaseCount} 组</td>
                            <td style="font-size:12px;font-family:var(--font-mono);">${p.timeLimitMs}ms / ${p.memoryLimitMb}MB</td>
                            <td style="font-family:var(--font-mono);">${p.submissionsCount} / ${p.acceptedCount}</td>
                            <td>
                              <div style="display:flex;gap:6px;">
                                <button class="btn btn-outline btn-sm" data-p-edit="${escHtml(p.id)}">编辑 / 测试点</button>
                                ${
                                  p.isCustom
                                    ? `<button class="btn btn-danger btn-sm" data-p-del="${escHtml(p.id)}">删除</button>`
                                    : ''
                                }
                              </div>
                            </td>
                          </tr>
                        `
                        )
                        .join('')
                    : `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--lg-muted);">无匹配题目</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>
      `;

      wireProblemEditorEvents();

      document.getElementById('btn-new-prob').onclick = () => {
        adminState.probEditorMode = 'create';
        adminState.editingProblem = null;
        renderProblemsTab();
      };
      document.getElementById('btn-batch-prob').onclick = () => {
        adminState.probEditorMode = 'batch';
        adminState.editingProblem = null;
        renderProblemsTab();
      };

      const applyProbFilter = () => {
        adminState.probSearch = document.getElementById('p-search').value;
        adminState.probTypeFilter = document.getElementById('p-type').value;
        renderProblemsTab();
      };
      document.getElementById('p-filter-go').onclick = applyProbFilter;
      document.getElementById('p-search').addEventListener('keydown', (e) => {
        if (!e.isComposing && e.keyCode !== 229 && e.key === 'Enter') applyProbFilter();
      });

      bodyEl.querySelectorAll('[data-p-edit]').forEach((btn) => {
        btn.onclick = async () => {
          try {
            const { problem } = await api(`/api/admin/problems/${btn.dataset.pEdit}`);
            adminState.probEditorMode = 'edit';
            adminState.editingProblem = problem;
            renderProblemsTab();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      });

      bodyEl.querySelectorAll('[data-p-del]').forEach((btn) => {
        btn.onclick = async () => {
          const pid = btn.dataset.pDel;
          if (!confirm(`确认永久删除自定义题目 ${pid} 及其测试点文件吗？`)) return;
          try {
            await api(`/api/admin/problems/${pid}`, { method: 'DELETE' });
            state.problemCache.delete(pid);
            await refreshBootstrap(true);
            showToast(`已删除题目 ${pid}`, 'ok');
            await renderProblemsTab();
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      });
    }

    function renderProblemEditorPanel() {
      if (!adminState.probEditorMode) return '';

      if (adminState.probEditorMode === 'batch') {
        const sampleJson = JSON.stringify(
          {
            problems: [
              {
                id: 'FSU01',
                title: '示例：两数之和',
                difficulty: '入门',
                tags: ['佛大高频', '模拟'],
                timeLimitMs: 1000,
                memoryLimitMb: 128,
                description: '给定两个整数 $a, b$，输出它们的和。',
                inputFormat: '一行两个整数 $a, b$。',
                outputFormat: '一行一个整数表示 $a+b$。',
                testCases: [
                  { input: '1 2', output: '3' },
                  { input: '-5 10', output: '5' }
                ]
              }
            ]
          },
          null,
          2
        );
        return `
          <div class="lg-card" style="margin-bottom:16px;border-top:3px solid var(--lg-blue);">
            <div class="lg-card-title">
              <span>JSON 批量导入自定义题目</span>
              <button class="btn btn-outline btn-sm" id="btn-close-prob-editor">关闭</button>
            </div>
            <div style="font-size:12.5px;color:var(--lg-muted);margin-bottom:8px;">
              提交包含 <code>problems</code> 数组的 JSON 对象，每题需包含 <code>id</code>、<code>title</code>、<code>description</code> 及非空的 <code>testCases</code> 数组。
            </div>
            <textarea id="batch-prob-json" class="selftest-area" style="min-height:220px;">${escHtml(sampleJson)}</textarea>
            <div style="margin-top:10px;display:flex;gap:8px;">
              <button class="btn btn-primary btn-sm" id="btn-submit-batch-prob">执行批量导入</button>
            </div>
          </div>
        `;
      }

      const isEdit = adminState.probEditorMode === 'edit' && adminState.editingProblem;
      const p = isEdit
        ? adminState.editingProblem
        : {
            id: '',
            title: '',
            difficulty: '入门',
            tags: ['佛大高频', '自定义题目'],
            timeLimitMs: 1000,
            memoryLimitMb: 128,
            checker: 'standard',
            eps: 1e-4,
            description: '',
            inputFormat: '',
            outputFormat: '',
            hint: '',
            solution: { approach: '', cpp: '', python: '' },
            testCases: [
              { input: '', output: '' },
              { input: '', output: '' }
            ]
          };
      const hasTruncatedTc = (p.testCases || []).some((tc) => tc.truncated);

      return `
        <div class="lg-card" style="margin-bottom:16px;border-top:3px solid var(--lg-blue);">
          <div class="lg-card-title">
            <span>${isEdit ? `编辑题目：${escHtml(p.id)} — ${escHtml(p.title)}` : '录入新题目'}</span>
            <button class="btn btn-outline btn-sm" id="btn-close-prob-editor">收起编辑器</button>
          </div>
          <form id="admin-prob-form" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:grid;grid-template-columns:140px 1fr 130px 115px 115px;gap:10px;">
              <div>
                <label class="admin-field-label">题号 *</label>
                <input id="ep-id" class="input-control" style="width:100%;" value="${escHtml(p.id)}" ${isEdit ? 'disabled' : 'required'} placeholder="如 FSU01" />
              </div>
              <div>
                <label class="admin-field-label">题目名称 *</label>
                <input id="ep-title" class="input-control" style="width:100%;" value="${escHtml(p.title)}" required />
              </div>
              <div>
                <label class="admin-field-label">难度</label>
                <select id="ep-diff" class="select-control" style="width:100%;">
                  ${['入门', '普及−', '普及/提高−', '普及+/提高'].map((d) => `<option value="${d}" ${p.difficulty === d ? 'selected' : ''}>${d}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="admin-field-label">时间限制(ms)</label>
                <input id="ep-tl" type="number" class="input-control" style="width:100%;" value="${p.timeLimitMs || 1000}" />
              </div>
              <div>
                <label class="admin-field-label">内存限制(MB)</label>
                <input id="ep-ml" type="number" class="input-control" style="width:100%;" value="${p.memoryLimitMb || 128}" />
              </div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 180px 140px;gap:10px;">
              <div>
                <label class="admin-field-label">算法标签（逗号分隔）</label>
                <input id="ep-tags" class="input-control" style="width:100%;" value="${escHtml((p.tags || []).join(', '))}" />
              </div>
              <div>
                <label class="admin-field-label">评测比较器</label>
                <select id="ep-checker" class="select-control" style="width:100%;">
                  <option value="standard" ${p.checker !== 'float_tokens' ? 'selected' : ''}>标准文本比较</option>
                  <option value="float_tokens" ${p.checker === 'float_tokens' ? 'selected' : ''}>浮点容差 (Special Judge)</option>
                </select>
              </div>
              <div>
                <label class="admin-field-label">浮点误差 eps</label>
                <input id="ep-eps" class="input-control" style="width:100%;" value="${escHtml(p.eps || '0.0001')}" />
              </div>
            </div>

            <div>
              <label class="admin-field-label">题目描述 *（支持 Markdown 与 $LaTeX$）</label>
              <textarea id="ep-desc" class="selftest-area" style="min-height:90px;" required>${escHtml(p.description || '')}</textarea>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div>
                <label class="admin-field-label">输入格式</label>
                <textarea id="ep-in-fmt" class="selftest-area" style="min-height:60px;">${escHtml(p.inputFormat || '')}</textarea>
              </div>
              <div>
                <label class="admin-field-label">输出格式</label>
                <textarea id="ep-out-fmt" class="selftest-area" style="min-height:60px;">${escHtml(p.outputFormat || '')}</textarea>
              </div>
            </div>

            <div>
              <label class="admin-field-label">说明 / 提示（数据范围等）</label>
              <textarea id="ep-hint" class="selftest-area" style="min-height:54px;">${escHtml(p.hint || '')}</textarea>
            </div>

            <details style="border:1px solid #e5e7eb;border-radius:5px;padding:10px 12px;background:#fafbfc;">
              <summary style="cursor:pointer;font-weight:600;font-size:13px;">参考题解与标程（展开编辑）</summary>
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;">
                <textarea id="ep-sol-approach" class="selftest-area" style="min-height:64px;" placeholder="解题思路...">${escHtml(p.solution?.approach || '')}</textarea>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                  <textarea id="ep-sol-cpp" class="selftest-area" style="min-height:100px;" placeholder="C++17 参考代码...">${escHtml(p.solution?.cpp || '')}</textarea>
                  <textarea id="ep-sol-py" class="selftest-area" style="min-height:100px;" placeholder="Python 3 参考代码...">${escHtml(p.solution?.python || '')}</textarea>
                </div>
              </div>
            </details>

            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:8px;">
                <label style="font-size:13px;font-weight:700;">测试点数据（.in / .out）</label>
                <div style="display:flex;gap:10px;align-items:center;">
                  ${
                    isEdit
                      ? `<label style="font-size:12.5px;display:inline-flex;align-items:center;gap:4px;">
                          <input type="checkbox" id="ep-keep-tc" ${hasTruncatedTc ? 'checked' : ''} />
                          <span>保留原有测试点文件不覆盖${hasTruncatedTc ? '（检测到超大测试点，已自动勾选）' : ''}</span>
                        </label>`
                      : ''
                  }
                  <button type="button" class="btn btn-outline btn-sm" id="btn-ep-add-tc">+ 添加测试点</button>
                </div>
              </div>
              <div id="ep-tc-rows" style="display:flex;flex-direction:column;gap:8px;"></div>
            </div>

            <div style="display:flex;gap:10px;">
              <button type="submit" class="btn btn-primary">${isEdit ? '保存题目修改' : '保存到题库'}</button>
              <button type="button" class="btn btn-outline" id="btn-cancel-prob-editor">取消</button>
            </div>
          </form>
        </div>
      `;
    }

    function wireProblemEditorEvents() {
      const closeBtn = document.getElementById('btn-close-prob-editor');
      if (closeBtn) {
        closeBtn.onclick = () => {
          adminState.probEditorMode = null;
          adminState.editingProblem = null;
          renderProblemsTab();
        };
      }
      const cancelBtn = document.getElementById('btn-cancel-prob-editor');
      if (cancelBtn) cancelBtn.onclick = () => closeBtn.click();

      if (adminState.probEditorMode === 'batch') {
        const subBtn = document.getElementById('btn-submit-batch-prob');
        if (subBtn) {
          subBtn.onclick = async () => {
            try {
              const parsed = JSON.parse(document.getElementById('batch-prob-json').value);
              const payload = Array.isArray(parsed) ? { problems: parsed } : parsed;
              const res = await api('/api/admin/problems/batch', {
                method: 'POST',
                body: JSON.stringify(payload)
              });
              state.problemCache.clear();
              await refreshBootstrap(true);
              const errStr = res.errors.length ? `，失败 ${res.errors.length} 题` : '';
              showToast(`批量导入成功 ${res.created.length} 题${errStr}`, res.errors.length ? 'err' : 'ok');
              adminState.probEditorMode = null;
              await renderProblemsTab();
            } catch (err) {
              showToast(`导入失败：${err.message}`, 'err');
            }
          };
        }
        return;
      }

      const form = document.getElementById('admin-prob-form');
      if (!form) return;

      const tcRowsEl = document.getElementById('ep-tc-rows');
      const addTcRow = (inVal = '', outVal = '') => {
        const idx = tcRowsEl.children.length + 1;
        const wrap = document.createElement('div');
        wrap.className = 'admin-tc-row';
        wrap.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <span style="font-size:12px;font-weight:700;color:var(--lg-muted);">测试点 #${idx}</span>
            <button type="button" class="btn btn-outline btn-sm btn-del-tc">移除</button>
          </div>
          <div class="selftest-grid" style="margin-top:0;">
            <textarea class="selftest-area tc-in" style="min-height:60px;" placeholder="测试点 #${idx} 输入 (.in)">${escHtml(inVal)}</textarea>
            <textarea class="selftest-area tc-out" style="min-height:60px;" placeholder="测试点 #${idx} 期望输出 (.out)">${escHtml(outVal)}</textarea>
          </div>
        `;
        wrap.querySelector('.btn-del-tc').onclick = () => wrap.remove();
        tcRowsEl.appendChild(wrap);
      };

      const initialTcs =
        adminState.probEditorMode === 'edit' && adminState.editingProblem?.testCases?.length
          ? adminState.editingProblem.testCases
          : [
              { input: '', output: '' },
              { input: '', output: '' }
            ];
      initialTcs.forEach((tc) => addTcRow(tc.input, tc.output));
      document.getElementById('btn-ep-add-tc').onclick = () => addTcRow();

      form.onsubmit = async (e) => {
        e.preventDefault();
        const isEdit = adminState.probEditorMode === 'edit' && adminState.editingProblem;
        const keepTcEl = document.getElementById('ep-keep-tc');
        const keepTestCases = Boolean(keepTcEl && keepTcEl.checked);
        const tcs = [];
        tcRowsEl.querySelectorAll('.admin-tc-row').forEach((row) => {
          const input = row.querySelector('.tc-in').value;
          const output = row.querySelector('.tc-out').value;
          if (input.trim() || output.trim()) tcs.push({ input, output });
        });
        if (!keepTestCases && !tcs.length) {
          showToast('请至少填写一组测试点，或勾选“保留原有测试点文件不覆盖”', 'err');
          return;
        }
        const payload = {
          id: document.getElementById('ep-id').value.trim().toUpperCase(),
          title: document.getElementById('ep-title').value.trim(),
          difficulty: document.getElementById('ep-diff').value,
          timeLimitMs: Number(document.getElementById('ep-tl').value) || 1000,
          memoryLimitMb: Number(document.getElementById('ep-ml').value) || 128,
          tags: document.getElementById('ep-tags').value.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
          checker: document.getElementById('ep-checker').value,
          eps: Number(document.getElementById('ep-eps').value) || 1e-4,
          description: document.getElementById('ep-desc').value,
          inputFormat: document.getElementById('ep-in-fmt').value,
          outputFormat: document.getElementById('ep-out-fmt').value,
          hint: document.getElementById('ep-hint').value,
          solution: {
            approach: document.getElementById('ep-sol-approach').value,
            cpp: document.getElementById('ep-sol-cpp').value,
            python: document.getElementById('ep-sol-py').value
          },
          keepTestCases,
          ...(keepTestCases ? {} : { testCases: tcs })
        };
        try {
          if (isEdit) {
            await api(`/api/admin/problems/${adminState.editingProblem.id}`, {
              method: 'PUT',
              body: JSON.stringify(payload)
            });
            showToast(`题目 ${adminState.editingProblem.id} 已更新`, 'ok');
          } else {
            const { problem } = await api('/api/problems', {
              method: 'POST',
              body: JSON.stringify(payload)
            });
            showToast(`题目 ${problem.id} 已创建`, 'ok');
          }
          state.problemCache.clear();
          await refreshBootstrap(true);
          adminState.probEditorMode = null;
          adminState.editingProblem = null;
          await renderProblemsTab();
        } catch (err) {
          showToast(err.message, 'err');
        }
      };
    }

    // ==================== Tab 4: Mock Exams & Sessions ====================
    async function renderMocksTab() {
      const { mockExams, sessions } = await api('/api/admin/mocks');
      bodyEl.innerHTML = `
        <div class="lg-card" style="margin-bottom:16px;">
          <div class="lg-card-title">创建新限时模拟赛（IOI 赛制）</div>
          <form id="admin-create-mock-form" style="display:flex;flex-direction:column;gap:10px;">
            <div style="display:grid;grid-template-columns:1fr 130px 130px;gap:10px;">
              <input id="cm-title" class="input-control" placeholder="模拟赛名称，例如：佛山大学复试机试考前冲刺卷 D *" required />
              <input id="cm-dur" type="number" class="input-control" value="120" min="10" max="360" placeholder="时长(分钟)" />
              <select id="cm-diff" class="select-control">
                <option value="入门">入门</option>
                <option value="入门 / 普及−">入门 / 普及−</option>
                <option value="冲刺综合">冲刺综合</option>
              </select>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <input id="cm-pids" class="input-control" placeholder="题目编号列表（逗号或空格分隔），如：B2006, B2053, B2084, B2099 *" required />
              <input id="cm-desc" class="input-control" placeholder="试卷说明（选填）" />
            </div>
            <div>
              <button type="submit" class="btn btn-primary btn-sm">发布模拟赛试卷</button>
            </div>
          </form>
        </div>

        <div class="lg-card" style="margin-bottom:16px;">
          <div class="lg-card-title">已有模拟赛试卷（共 ${mockExams.length} 套）</div>
          <div class="table-wrap">
            <table class="lg-table">
              <thead>
                <tr>
                  <th>试卷名称</th>
                  <th>时长 / 难度</th>
                  <th>包含题目</th>
                  <th>说明</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                ${mockExams
                  .map(
                    (m) => `
                    <tr>
                      <td><strong>${escHtml(m.title)}</strong></td>
                      <td style="white-space:nowrap;">${m.durationMinutes} 分钟 · ${escHtml(m.difficulty || '入门')}</td>
                      <td>
                        <div style="display:flex;gap:4px;flex-wrap:wrap;">
                          ${(m.problemIds || []).map((pid) => `<a href="#/problem/${escHtml(pid)}" class="tag-chip">${escHtml(pid)}</a>`).join('')}
                        </div>
                      </td>
                      <td style="font-size:12.5px;color:var(--lg-muted);">${escHtml(m.description || '')}</td>
                      <td><button class="btn btn-danger btn-sm" data-m-del="${escHtml(m.id)}" data-m-title="${escHtml(m.title)}">删除试卷</button></td>
                    </tr>
                  `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="lg-card">
          <div class="lg-card-title">全员模拟赛场次监控（最近 ${sessions.length} 场）</div>
          <div class="table-wrap">
            <table class="lg-table">
              <thead>
                <tr>
                  <th>考生</th>
                  <th>试卷名称</th>
                  <th>开始时间</th>
                  <th>状态</th>
                  <th>各题得分</th>
                  <th>总分</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                ${
                  sessions.length
                    ? sessions
                        .map((s) => {
                          const expired = !s.finishedAt && new Date(s.endsAt).getTime() <= Date.now();
                          const statusHtml = s.finishedAt
                            ? '<span class="verdict-pill v-AC">已交卷</span>'
                            : expired
                            ? '<span class="verdict-pill v-CE">已超时</span>'
                            : '<span class="verdict-pill v-JUDGING">考试中</span>';
                          return `
                            <tr>
                              <td><strong>${escHtml(s.nickname)}</strong> <span style="font-size:12px;color:var(--lg-muted);">(${escHtml(s.username)})</span></td>
                              <td>${escHtml(s.examTitle)}</td>
                              <td style="font-size:12px;color:var(--lg-muted);white-space:nowrap;">${escHtml(formatTime(s.startedAt))}</td>
                              <td>${statusHtml}</td>
                              <td>
                                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                                  ${(s.problemIds || [])
                                    .map((pid) => {
                                      const sc = s.scores?.[pid]?.score || 0;
                                      return `<span class="tag-chip" style="${sc === 100 ? 'background:#ecfdf5;color:#047857;' : ''}">${escHtml(pid)}: ${sc}</span>`;
                                    })
                                    .join('')}
                                </div>
                              </td>
                              <td style="font-family:var(--font-mono);font-weight:700;">${s.totalScore} / ${s.maxScore}</td>
                              <td>
                                ${
                                  !s.finishedAt
                                    ? `<button class="btn btn-outline btn-sm" data-ms-finish="${escHtml(s.id)}">强制交卷</button>`
                                    : '<span style="font-size:12px;color:var(--lg-muted);">—</span>'
                                }
                              </td>
                            </tr>
                          `;
                        })
                        .join('')
                    : `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--lg-muted);">暂无考生参加模拟赛记录</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('admin-create-mock-form').onsubmit = async (e) => {
        e.preventDefault();
        const pids = document
          .getElementById('cm-pids')
          .value.split(/[,，\s]+/)
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean);
        try {
          await api('/api/admin/mocks', {
            method: 'POST',
            body: JSON.stringify({
              title: document.getElementById('cm-title').value.trim(),
              durationMinutes: Number(document.getElementById('cm-dur').value) || 120,
              difficulty: document.getElementById('cm-diff').value,
              problemIds: pids,
              description: document.getElementById('cm-desc').value.trim()
            })
          });
          showToast('新模拟赛已发布', 'ok');
          await refreshBootstrap();
          await renderMocksTab();
        } catch (err) {
          showToast(err.message, 'err');
        }
      };

      bodyEl.querySelectorAll('[data-m-del]').forEach((btn) => {
        btn.onclick = async () => {
          if (!confirm(`确认删除模拟赛试卷「${btn.dataset.mTitle}」吗？`)) return;
          try {
            await api(`/api/admin/mocks/${btn.dataset.mDel}`, { method: 'DELETE' });
            showToast('模拟赛试卷已删除', 'ok');
            await refreshBootstrap();
            await renderMocksTab();
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      });

      bodyEl.querySelectorAll('[data-ms-finish]').forEach((btn) => {
        btn.onclick = async () => {
          if (!confirm('确认强制结束该考生的模拟赛并结算当前分数吗？')) return;
          try {
            await api(`/api/admin/mock-sessions/${btn.dataset.msFinish}/finish`, { method: 'POST' });
            showToast('已强制交卷', 'ok');
            await renderMocksTab();
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      });
    }

    // ==================== Tab 5: Submissions Audit & Rejudge ====================
    async function renderSubmissionsTab() {
      const f = adminState.subFilters;
      const qs = new URLSearchParams();
      if (f.username.trim()) qs.set('username', f.username.trim());
      if (f.problemId.trim()) qs.set('problemId', f.problemId.trim().toUpperCase());
      if (f.status !== 'all') qs.set('status', f.status);
      if (f.language !== 'all') qs.set('language', f.language);

      const { submissions } = await api(`/api/admin/submissions?${qs.toString()}`);
      const langs = state.bootstrap?.languages || [];

      bodyEl.innerHTML = `
        <div class="lg-card">
          <div class="lg-card-title">
            <span>全局提交审计与重测（当前显示 ${submissions.length} 条）</span>
            <span style="font-size:12px;color:var(--lg-muted);font-weight:400;">管理员点击记录编号可直接查阅任意考生提交的源代码</span>
          </div>

          <div class="filter-bar" style="margin-bottom:12px;">
            <input id="sf-user" class="input-control" style="width:150px;" placeholder="用户名/昵称" value="${escHtml(f.username)}" />
            <input id="sf-pid" class="input-control" style="width:120px;" placeholder="题号如 B2001" value="${escHtml(f.problemId)}" />
            <select id="sf-status" class="select-control">
              <option value="all" ${f.status === 'all' ? 'selected' : ''}>全部状态</option>
              ${['AC', 'WA', 'TLE', 'MLE', 'RE', 'CE'].map((st) => `<option value="${st}" ${f.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
            <select id="sf-lang" class="select-control">
              <option value="all" ${f.language === 'all' ? 'selected' : ''}>全部语言</option>
              ${langs.map((l) => `<option value="${l.id}" ${f.language === l.id ? 'selected' : ''}>${escHtml(l.name)}</option>`).join('')}
            </select>
            <button class="btn btn-primary btn-sm" id="sf-go">查询</button>
            <button class="btn btn-outline btn-sm" id="sf-clear">重置</button>
          </div>

          <div class="table-wrap">
            <table class="lg-table">
              <thead>
                <tr>
                  <th>记录号</th>
                  <th>考生</th>
                  <th>题目</th>
                  <th>结果 / 得分</th>
                  <th>语言</th>
                  <th>耗时 / 内存</th>
                  <th>提交时间</th>
                  <th style="min-width:170px;">操作</th>
                </tr>
              </thead>
              <tbody>
                ${
                  submissions.length
                    ? submissions
                        .map(
                          (s) => `
                          <tr>
                            <td><a href="#/record/${escHtml(s.id)}" style="font-family:var(--font-mono);font-weight:700;color:var(--lg-blue);">${escHtml(s.id)}</a></td>
                            <td>${escHtml(s.nickname)} <span style="font-size:11.5px;color:var(--lg-muted);">(${escHtml(s.username)})</span></td>
                            <td><a href="#/problem/${escHtml(s.problemId)}" class="prob-link">${escHtml(s.problemId)} ${escHtml(s.problemTitle || '')}</a></td>
                            <td>
                              <span class="verdict-pill v-${escHtml(s.status)}">${s.status === 'QUEUED' ? '等待结果' : escHtml(s.status)}</span>
                              <span style="font-family:var(--font-mono);font-weight:700;margin-left:4px;">${s.score ?? '—'}</span>
                            </td>
                            <td style="font-size:12.5px;">${escHtml(s.languageName || s.language)}${s.enableO2 ? ' (O2)' : ''}</td>
                            <td style="font-size:12px;font-family:var(--font-mono);">${s.totalTimeMs || 0}ms / ${formatMem(s.maxMemoryKb)}</td>
                            <td style="font-size:12px;color:var(--lg-muted);white-space:nowrap;">${escHtml(formatTime(s.createdAt))}</td>
                            <td>
                              <div style="display:flex;gap:5px;">
                                <a class="btn btn-outline btn-sm" href="#/record/${escHtml(s.id)}">查代码</a>
                                <button class="btn btn-outline btn-sm" data-s-rejudge="${escHtml(s.id)}">重测</button>
                                <button class="btn btn-danger btn-sm" data-s-del="${escHtml(s.id)}">删除</button>
                              </div>
                            </td>
                          </tr>
                        `
                        )
                        .join('')
                    : `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--lg-muted);">暂无符合条件的提交记录</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>
      `;

      const doQuery = () => {
        adminState.subFilters = {
          username: document.getElementById('sf-user').value,
          problemId: document.getElementById('sf-pid').value,
          status: document.getElementById('sf-status').value,
          language: document.getElementById('sf-lang').value
        };
        renderSubmissionsTab();
      };
      document.getElementById('sf-go').onclick = doQuery;
      document.getElementById('sf-user').addEventListener('keydown', (e) => {
        if (!e.isComposing && e.keyCode !== 229 && e.key === 'Enter') doQuery();
      });
      document.getElementById('sf-pid').addEventListener('keydown', (e) => {
        if (!e.isComposing && e.keyCode !== 229 && e.key === 'Enter') doQuery();
      });
      document.getElementById('sf-clear').onclick = () => {
        adminState.subFilters = { username: '', problemId: '', status: 'all', language: 'all' };
        renderSubmissionsTab();
      };

      bodyEl.querySelectorAll('[data-s-rejudge]').forEach((btn) => {
        btn.onclick = async () => {
          const sid = btn.dataset.sRejudge;
          btn.disabled = true;
          btn.textContent = '重测中...';
          try {
            const { submission } = await api(`/api/admin/submissions/${sid}/rejudge`, { method: 'POST' });
            state.lastSubmissionCache = null;
            showToast(`记录 ${sid} 重测完成：${submission.status} (${submission.score} 分)`, submission.status === 'AC' ? 'ok' : 'err');
            await refreshBootstrap();
            await renderSubmissionsTab();
          } catch (err) {
            showToast(err.message, 'err');
            btn.disabled = false;
            btn.textContent = '重测';
          }
        };
      });

      bodyEl.querySelectorAll('[data-s-del]').forEach((btn) => {
        btn.onclick = async () => {
          const sid = btn.dataset.sDel;
          if (!confirm(`确认删除提交记录 ${sid} 吗？删除后该考生的过题统计将同步更新。`)) return;
          try {
            await api(`/api/admin/submissions/${sid}`, { method: 'DELETE' });
            showToast(`已删除提交记录 ${sid}`, 'ok');
            await refreshBootstrap();
            await renderSubmissionsTab();
          } catch (err) {
            showToast(err.message, 'err');
          }
        };
      });
    }

    // ==================== Tab 6: Audit Logs ====================
    async function renderAuditTab() {
      const { logs } = await api('/api/admin/audit');
      bodyEl.innerHTML = `
        <div class="lg-card">
          <div class="lg-card-title">
            <span>管理员操作审计日志（最近 ${logs.length} 条）</span>
            <button class="btn btn-outline btn-sm" id="btn-audit-reload">刷新日志</button>
          </div>
          <div class="table-wrap">
            <table class="lg-table">
              <thead>
                <tr>
                  <th style="width:170px;">操作时间</th>
                  <th style="width:140px;">操作管理员</th>
                  <th style="width:160px;">操作类型</th>
                  <th>变更详情</th>
                </tr>
              </thead>
              <tbody>
                ${
                  logs.length
                    ? logs
                        .map(
                          (l) => `
                          <tr>
                            <td style="font-size:12.5px;color:var(--lg-muted);white-space:nowrap;">${escHtml(formatTime(l.createdAt))}</td>
                            <td><strong>${escHtml(l.actorName)}</strong></td>
                            <td><span class="tag-chip">${escHtml(l.action)}</span></td>
                            <td style="font-size:12.5px;word-break:break-all;">${escHtml(l.detail)}</td>
                          </tr>
                        `
                        )
                        .join('')
                    : `<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--lg-muted);">暂无操作日志</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>
      `;
      document.getElementById('btn-audit-reload').onclick = () => renderAuditTab();
    }

    loadActiveTab();
  }

  window.renderAdminDashboard = renderAdminDashboard;
})();
