const os = require('os');

/**
 * Modular Admin Backend API Router (/api/admin/*)
 * Every route strictly requires an authenticated user with role === 'admin'.
 */
function csvCell(v) {
  const s = String(v ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

async function handleAdminRoute({ req, res, pathname, searchParams, currentUser, store, judgePool, LANGUAGES, judgeSubmission, sendJson, readJsonBody }) {
  if (!pathname.startsWith('/api/admin/')) return false;

  if (!currentUser) {
    sendJson(res, 401, { error: '请先登录管理员账号' }, req);
    return true;
  }
  if (currentUser.role !== 'admin') {
    sendJson(res, 403, { error: '权限不足：仅管理员可访问后台管理系统' }, req);
    return true;
  }

  try {
  // ---- 1. Overview & System Metrics ----
  if (req.method === 'GET' && pathname === '/api/admin/overview') {
    const verdictCounts = { AC: 0, WA: 0, TLE: 0, MLE: 0, RE: 0, CE: 0 };
    const langCounts = {};
    for (const s of store.history.overview()) {
      verdictCounts[s.status] = (verdictCounts[s.status] || 0) + s.n;
      langCounts[s.languageName] = (langCounts[s.languageName] || 0) + s.n;
    }
    const totalSubs = store.history.count();
    const acRate = totalSubs > 0 ? Math.round((verdictCounts.AC / totalSubs) * 100) : 0;
    const customProbCount = Array.from(store.problems.values()).filter((p) => p.isCustom).length;
    const sessions = store.mockSessions;
    const activeMockSessions = sessions.filter((s) => !s.finishedAt && new Date(s.endsAt).getTime() > Date.now()).length;

    sendJson(
      res,
      200,
      {
        stats: {
          totalUsers: store.users.length,
          adminCount: store.users.filter((u) => u.role === 'admin' && !u.disabled).length,
          disabledUsers: store.users.filter((u) => u.disabled).length,
          totalProblems: store.problems.size,
          builtinProblems: store.problems.size - customProbCount,
          customProblems: customProbCount,
          totalSubmissions: totalSubs,
          acRate,
          verdictCounts,
          langCounts,
          mockExamsCount: store.mockExams.length,
          totalMockSessions: sessions.length,
          activeMockSessions
        },
        system: {
          hostname: os.hostname(),
          platform: `${os.type()} ${os.arch()}`,
          cpuCores: os.cpus().length,
          loadAvg: os.loadavg().map((x) => Number(x.toFixed(2))),
          memTotalMb: Math.round(os.totalmem() / 1048576),
          memFreeMb: Math.round(os.freemem() / 1048576),
          processRssMb: Math.round(process.memoryUsage().rss / 1048576),
          uptimeSeconds: Math.round(process.uptime()),
          judgePool: judgePool.stats(),
          languages: LANGUAGES
        },
        settings: store.getSettings(),
        recentLogs: store.getAuditLogs(15)
      },
      req
    );
    return true;
  }

  // ---- 2. Settings ----
  if (req.method === 'GET' && pathname === '/api/admin/settings') {
    sendJson(res, 200, { settings: store.getSettings() }, req);
    return true;
  }
  if (req.method === 'PUT' && pathname === '/api/admin/settings') {
    const body = await readJsonBody(req);
    const settings = store.updateSettings(body, currentUser);
    sendJson(res, 200, { settings }, req);
    return true;
  }

  // ---- 3. Users Management ----
  if (req.method === 'GET' && pathname === '/api/admin/users') {
    sendJson(res, 200, { users: store.listUsersDetailed() }, req);
    return true;
  }

  if (req.method === 'POST' && pathname === '/api/admin/users') {
    const body = await readJsonBody(req);
    // Support single creation or batch creation ({ users: [...] })
    if (Array.isArray(body.users)) {
      const created = [];
      const errors = [];
      for (const row of body.users) {
        try {
          const { user } = store.registerUser(
            { username: row.username, nickname: row.nickname, password: row.password },
            { bypassGate: true, role: row.role === 'admin' ? 'admin' : 'student' }
          );
          created.push(user);
        } catch (err) {
          errors.push({ username: row.username || '(空)', error: err.message });
        }
      }
      store.addAuditLog(currentUser, '批量创建用户', `成功 ${created.length} 人，失败 ${errors.length} 人`);
      sendJson(res, 201, { created, errors }, req);
      return true;
    }
    const { user } = store.registerUser(body, {
      bypassGate: true,
      role: body.role === 'admin' ? 'admin' : 'student'
    });
    store.addAuditLog(currentUser, '新建用户', `${user.username} (${user.role})`);
    sendJson(res, 201, { user }, req);
    return true;
  }

  const userResetPwdMatch = /^\/api\/admin\/users\/([A-Za-z0-9_-]+)\/reset-password$/.exec(pathname);
  if (req.method === 'POST' && userResetPwdMatch) {
    const body = await readJsonBody(req);
    const user = store.adminResetPassword(userResetPwdMatch[1], body.password, currentUser);
    sendJson(res, 200, { user }, req);
    return true;
  }

  const userResetProgMatch = /^\/api\/admin\/users\/([A-Za-z0-9_-]+)\/reset-progress$/.exec(pathname);
  if (req.method === 'POST' && userResetProgMatch) {
    const target = store.users.find((u) => u.id === userResetProgMatch[1]);
    if (!target) {
      sendJson(res, 404, { error: '用户不存在' }, req);
      return true;
    }
    store.resetUserProgress(target.id);
    store.addAuditLog(currentUser, '清空考生进度', target.username);
    sendJson(res, 200, { ok: true }, req);
    return true;
  }

  const userIdMatch = /^\/api\/admin\/users\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (userIdMatch) {
    if (req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const user = store.adminUpdateUser(userIdMatch[1], body, currentUser);
      sendJson(res, 200, { user }, req);
      return true;
    }
    if (req.method === 'DELETE') {
      store.adminDeleteUser(userIdMatch[1], currentUser);
      sendJson(res, 200, { ok: true }, req);
      return true;
    }
  }

  // ---- 4. Problems Management ----
  if (req.method === 'GET' && pathname === '/api/admin/problems') {
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const globalStats = store.getGlobalProblemStatsMap();
    let list = Array.from(store.problems.values()).map((p) => {
      const g = globalStats.get(p.id) || { total: 0, ac: 0 };
      return {
        id: p.id,
        title: p.title,
        difficulty: p.difficulty,
        tags: p.tags || [],
        timeLimitMs: p.timeLimitMs,
        memoryLimitMb: p.memoryLimitMb,
        checker: p.checker || 'standard',
        testCaseCount: p.testCaseCount,
        isCustom: Boolean(p.isCustom),
        submissionsCount: g.total,
        acceptedCount: g.ac
      };
    });
    if (q) {
      list = list.filter((p) => p.id.toLowerCase().includes(q) || p.title.toLowerCase().includes(q));
    }
    sendJson(res, 200, { problems: list }, req);
    return true;
  }

  if (req.method === 'POST' && pathname === '/api/admin/problems/batch') {
    const body = await readJsonBody(req, 5 * 1024 * 1024);
    const items = Array.isArray(body.problems) ? body.problems : [];
    if (!items.length) {
      sendJson(res, 400, { error: '请提供非空的 problems 数组' }, req);
      return true;
    }
    const created = [];
    const errors = [];
    for (const item of items) {
      try {
        const p = store.createCustomProblem(item);
        created.push({ id: p.id, title: p.title });
      } catch (err) {
        errors.push({ id: item.id || '(空)', error: err.message });
      }
    }
    store.addAuditLog(currentUser, '批量导入题目', `成功 ${created.length} 题，失败 ${errors.length} 题`);
    sendJson(res, 201, { created, errors }, req);
    return true;
  }

  const probDetailMatch = /^\/api\/admin\/problems\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (probDetailMatch) {
    const pid = probDetailMatch[1].toUpperCase();
    if (req.method === 'GET') {
      const prob = store.getProblemWithTestCases(pid);
      if (!prob) {
        sendJson(res, 404, { error: '题目不存在' }, req);
        return true;
      }
      sendJson(res, 200, { problem: prob }, req);
      return true;
    }
    if (req.method === 'PUT') {
      const body = await readJsonBody(req, 4 * 1024 * 1024);
      const updated = store.updateProblem(pid, body);
      store.addAuditLog(currentUser, '编辑题目', `${pid} ${updated.title}`);
      sendJson(res, 200, { problem: updated }, req);
      return true;
    }
    if (req.method === 'DELETE') {
      store.deleteCustomProblem(pid);
      store.addAuditLog(currentUser, '删除自定义题目', pid);
      sendJson(res, 200, { ok: true }, req);
      return true;
    }
  }

  // ---- 5. Mock Exams & Sessions Management ----
  if (req.method === 'GET' && pathname === '/api/admin/mocks') {
    sendJson(
      res,
      200,
      {
        mockExams: store.mockExams,
        sessions: store.listAllMockSessions(200)
      },
      req
    );
    return true;
  }

  if (req.method === 'POST' && pathname === '/api/admin/mocks') {
    const body = await readJsonBody(req);
    const exam = store.createMockExam(body, currentUser);
    sendJson(res, 201, { exam }, req);
    return true;
  }

  const mockDelMatch = /^\/api\/admin\/mocks\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (req.method === 'DELETE' && mockDelMatch) {
    store.deleteMockExam(mockDelMatch[1], currentUser);
    sendJson(res, 200, { ok: true }, req);
    return true;
  }

  const sessFinishMatch = /^\/api\/admin\/mock-sessions\/([A-Za-z0-9_-]+)\/finish$/.exec(pathname);
  if (req.method === 'POST' && sessFinishMatch) {
    const session = store.adminForceFinishMockSession(sessFinishMatch[1], currentUser);
    sendJson(res, 200, { session }, req);
    return true;
  }

  // ---- 6. Submissions Audit, Delete & Rejudge ----
  if (req.method === 'GET' && pathname === '/api/admin/submissions') {
    const items = store.listSubmissions({
      username: searchParams.get('username') || '',
      problemId: searchParams.get('problemId') || '',
      status: searchParams.get('status') || 'all',
      language: searchParams.get('language') || 'all'
    });
    sendJson(res, 200, { submissions: items }, req);
    return true;
  }

  const rejudgeMatch = /^\/api\/admin\/submissions\/([A-Za-z0-9_-]+)\/rejudge$/.exec(pathname);
  if (req.method === 'POST' && rejudgeMatch) {
    const sub = store.getSubmission(rejudgeMatch[1]);
    if (!sub) {
      sendJson(res, 404, { error: '提交记录不存在' }, req);
      return true;
    }
    if (sub.status === 'QUEUED') throw new Error('请等本次评测结束后再重测');
    const problem = store.getProblem(sub.problemId);
    if (!problem) {
      sendJson(res, 404, { error: '对应题目已不存在' }, req);
      return true;
    }
    const tdDir = store.getProblemTestdataDir(problem.id);
    const judgeResult = await judgePool.run(() =>
      judgeSubmission({
        problem,
        testdataDir: tdDir,
        language: sub.language,
        code: sub.code,
        enableO2: Boolean(sub.enableO2)
      })
    );
    const updated = store.updateSubmissionResult(sub.id, judgeResult);
    store.addAuditLog(currentUser, '重新评测', `${sub.id} (${sub.problemId}) -> ${updated.status} (${updated.score})`);
    sendJson(res, 200, { submission: updated }, req);
    return true;
  }

  const subDelMatch = /^\/api\/admin\/submissions\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (req.method === 'DELETE' && subDelMatch) {
    store.deleteSubmission(subDelMatch[1], currentUser);
    sendJson(res, 200, { ok: true }, req);
    return true;
  }

  // ---- 7. Audit Logs ----
  if (req.method === 'GET' && pathname === '/api/admin/audit') {
    sendJson(res, 200, { logs: store.getAuditLogs(150) }, req);
    return true;
  }

  // ---- 8. CSV Score Export & JSON Backup ----
  if (req.method === 'GET' && pathname === '/api/admin/export/scores.csv') {
    const lb = store.getLeaderboard();
    const header = ['排名', '用户名', '显示昵称', '角色', '已通过题数', '总最高分', '提交次数', '通过率(%)', '模拟赛最高分', '最近活跃时间'];
    const lines = [header.map(csvCell).join(',')];
    for (const r of lb) {
      lines.push(
        [
          r.rank,
          r.username,
          r.nickname,
          r.role === 'admin' ? '管理员' : '考生',
          r.solvedCount,
          r.totalBestScore,
          r.totalSubmissions,
          r.acRate,
          r.bestMockScore,
          r.lastActiveAt || ''
        ]
          .map(csvCell)
          .join(',')
      );
    }
    const csv = '\uFEFF' + lines.join('\r\n') + '\r\n';
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="fsu-oj-scores-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store'
    });
    res.end(csv);
    store.addAuditLog(currentUser, '导出成绩 CSV', `共 ${lb.length} 条考生记录`);
    return true;
  }

  if (req.method === 'GET' && pathname === '/api/admin/backup') {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings: store.getSettings(),
      users: store.users.map((u) => store.sanitizeUser(u)),
      mockExams: store.mockExams,
      mockSessions: store.mockSessions,
      submissionsCount: store.history.count(),
      leaderboard: store.getLeaderboard()
    };
    const raw = JSON.stringify(payload, null, 2);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="fsu-oj-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store'
    });
    res.end(raw);
    store.addAuditLog(currentUser, '导出数据快照', `users=${store.users.length}, subs=${store.history.count()}`);
    return true;
  }

  sendJson(res, 404, { error: '管理员 API 接口不存在' }, req);
  return true;
  } catch (err) {
    sendJson(res, err.statusCode || 400, { error: err.message || '管理员操作失败' }, req);
    return true;
  }
}

module.exports = { handleAdminRoute };
