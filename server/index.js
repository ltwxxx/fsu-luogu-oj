#!/usr/bin/env node
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { URL } = require('url');

const store = require('./store');
const { LANGUAGES, LANG_MAP, judgeSubmission, runCustomCode } = require('./judge');
const { handleAdminRoute } = require('./admin');

const PORT = Number(process.env.PORT) || 7860;
const HOST = process.env.HOST || '0.0.0.0';
const JUDGE_CONCURRENCY = Math.max(1, Math.min(8, Number(process.env.JUDGE_CONCURRENCY) || 4));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const MAX_CODE_BYTES = 64 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

// ==================== Bounded Concurrent Judge Pool ====================
const createWorkerPool = require('./pool');
const judgePool = createWorkerPool(JUDGE_CONCURRENCY, store, judgeSubmission);

// ==================== Rate Limiting ====================
const rateBuckets = new Map();
function checkRateLimit(key, maxPerMinute) {
  const now = Date.now();
  const windowStart = now - 60000;
  const list = (rateBuckets.get(key) || []).filter((ts) => ts > windowStart);
  if (list.length >= maxPerMinute) {
    rateBuckets.set(key, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(key, list);
  return true;
}

function getClientIp(req) {
  return (
    (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'local'
  );
}

// ==================== Auth Cookie / Header Helpers ====================
function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  }
  return out;
}

function getCurrentUser(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    const u = store.getUserFromToken(auth.slice(7).trim());
    if (u) return u;
  }
  const cookies = parseCookies(req);
  if (cookies.fsu_oj_token) {
    return store.getUserFromToken(cookies.fsu_oj_token);
  }
  return null;
}

function makeAuthCookie(token, clear = false) {
  if (clear) {
    return 'fsu_oj_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
  }
  const maxAge = 30 * 24 * 3600;
  return `fsu_oj_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

// ==================== Response & Static Helpers ====================
function sendJson(res, statusCode, payload, req, extraHeaders = {}) {
  const raw = Buffer.from(JSON.stringify(payload), 'utf8');
  const acceptEnc = (req?.headers?.['accept-encoding'] || '').toString();
  if (raw.length > 512 && acceptEnc.includes('gzip')) {
    const gz = zlib.gzipSync(raw, { level: 6 });
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Encoding': 'gzip',
      Vary: 'Accept-Encoding',
      'Cache-Control': 'no-store',
      ...extraHeaders
    });
    res.end(gz);
    return;
  }
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(raw);
}

function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('请求体过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('JSON 格式解析失败'));
      }
    });
    req.on('error', reject);
  });
}

const staticCache = new Map();
function serveStatic(res, pathname, req) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  let fullPath = path.normalize(path.join(PUBLIC_DIR, safePath));
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    fullPath = path.join(PUBLIC_DIR, 'index.html');
  }
  const stat = fs.statSync(fullPath);
  const ext = path.extname(fullPath);
  const etag = `"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
  if (req?.headers?.['if-none-match'] === etag) {
    res.writeHead(304, { ETag: etag });
    res.end();
    return;
  }
  let cached = staticCache.get(fullPath);
  if (!cached || cached.mtimeMs !== stat.mtimeMs) {
    const raw = fs.readFileSync(fullPath);
    const gz = zlib.gzipSync(raw, { level: 6 });
    cached = { mtimeMs: stat.mtimeMs, raw, gz, etag };
    staticCache.set(fullPath, cached);
  }
  const acceptEnc = (req?.headers?.['accept-encoding'] || '').toString();
  const useGz = acceptEnc.includes('gzip');
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    ...(useGz ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
    ETag: etag,
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
  });
  res.end(useGz ? cached.gz : cached.raw);
}

// ==================== HTTP Router ====================
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const { pathname, searchParams } = parsedUrl;

  try {
    if (req.method === 'GET' && pathname === '/healthz') {
      return sendJson(res, 200, { ok: true, problems: store.problems.size, judge: judgePool.stats() }, req);
    }

    if (pathname.startsWith('/api/')) {
      const currentUser = getCurrentUser(req);

      // ---- Admin Backend APIs (/api/admin/*) ----
      if (pathname.startsWith('/api/admin/')) {
        await handleAdminRoute({
          req,
          res,
          pathname,
          searchParams,
          currentUser,
          store,
          judgePool,
          LANGUAGES,
          judgeSubmission,
          sendJson,
          readJsonBody
        });
        return;
      }

      // ---- Auth APIs ----
      if (req.method === 'GET' && pathname === '/api/auth/me') {
        return sendJson(res, 200, { user: currentUser }, req);
      }

      if (req.method === 'POST' && pathname === '/api/auth/register') {
        if (!checkRateLimit(`reg:${getClientIp(req)}`, 60)) {
          return sendJson(res, 429, { error: '注册操作过于频繁，请稍后再试' }, req);
        }
        try {
          const body = await readJsonBody(req);
          const { user, token } = store.registerUser(body);
          return sendJson(res, 201, { user, token }, req, { 'Set-Cookie': makeAuthCookie(token) });
        } catch (err) {
          return sendJson(res, 400, { error: err.message || '注册失败' }, req);
        }
      }

      if (req.method === 'POST' && pathname === '/api/auth/login') {
        if (!checkRateLimit(`login:${getClientIp(req)}`, 120)) {
          return sendJson(res, 429, { error: '登录尝试过于频繁，请稍后再试' }, req);
        }
        try {
          const body = await readJsonBody(req);
          const { user, token } = await store.loginUser(body);
          return sendJson(res, 200, { user, token }, req, { 'Set-Cookie': makeAuthCookie(token) });
        } catch (err) {
          return sendJson(res, 400, { error: err.message || '登录失败' }, req);
        }
      }

      if (req.method === 'POST' && pathname === '/api/auth/logout') {
        return sendJson(res, 200, { ok: true }, req, { 'Set-Cookie': makeAuthCookie('', true) });
      }

      // ---- Bootstrap ----
      if (req.method === 'GET' && pathname === '/api/bootstrap') {
        const uid = currentUser?.id || null;
        const userStats = store.getUserStatsMap(uid);
        const globalStats = store.getGlobalProblemStatsMap();
        let solvedCount = 0;
        let triedCount = 0;
        for (const st of userStats.values()) {
          if (st.status === 'AC') solvedCount++;
          else if (st.status === 'TRY') triedCount++;
        }
        const listsWithProgress = store.trainingLists.map((l) => {
          const solved = l.problemIds.filter((pid) => userStats.get(pid)?.status === 'AC').length;
          return { ...l, solvedCount: solved, totalCount: l.problemIds.length };
        });

        const problemsList = store.listProblems({}, uid, globalStats, userStats);
        const settings = store.getSettings();
        const hideSolutions = !settings.allowSolutions && currentUser?.role !== 'admin';
        const fullMap = {};
        if (searchParams.get('full') === '1') {
          const allIds = problemsList.map((p) => p.id);
          allIds.forEach((pid, idx) => {
            const p = store.getProblem(pid);
            const g = globalStats.get(pid) || { total: 0, ac: 0 };
            const u = userStats.get(pid) || { bestScore: -1, status: 'NONE' };
            fullMap[pid] = {
              ...p,
              solution: hideSolutions ? null : p.solution,
              userStatus: u.status,
              bestScore: u.bestScore,
              submissionsCount: g.total,
              acceptedCount: g.ac,
              prevId: idx > 0 ? allIds[idx - 1] : null,
              nextId: idx < allIds.length - 1 ? allIds[idx + 1] : null
            };
          });
        }

        return sendJson(
          res,
          200,
          {
            siteName: '佛山大学复试机试模拟平台',
            currentUser,
            settings,
            registeredUsersCount: store.users.length,
            totalProblems: store.problems.size,
            solvedCount,
            triedCount,
            totalSubmissions: store.history.count(),
            judgePool: judgePool.stats(),
            languages: LANGUAGES,
            tags: store.getAllTags(),
            trainingLists: listsWithProgress,
            mockExams: store.mockExams,
            mockSessions: store.getUserMockSessions(uid),
            problems: problemsList,
            ...(searchParams.get('full') === '1' ? { problemDetails: fullMap } : {})
          },
          req
        );
      }

      // ---- Leaderboard ----
      if (req.method === 'GET' && pathname === '/api/leaderboard') {
        return sendJson(
          res,
          200,
          {
            leaderboard: store.getLeaderboard(),
            totalProblems: store.problems.size
          },
          req
        );
      }

      // ---- Problems ----
      if (req.method === 'GET' && pathname === '/api/problems') {
        const items = store.listProblems(
          {
            q: searchParams.get('q') || '',
            listId: searchParams.get('listId') || 'all',
            difficulty: searchParams.get('difficulty') || 'all',
            tag: searchParams.get('tag') || 'all',
            status: searchParams.get('status') || 'all'
          },
          currentUser?.id || null
        );
        return sendJson(res, 200, { problems: items, total: items.length }, req);
      }

      if (req.method === 'POST' && pathname === '/api/problems') {
        if (!currentUser) return sendJson(res, 401, { error: '请先登录后再添加题目' }, req);
        if (currentUser.role !== 'admin') {
          return sendJson(res, 403, { error: '仅管理员（首位注册账号）可向题库新增题目' }, req);
        }
        try {
          const body = await readJsonBody(req, 4 * 1024 * 1024);
          const created = store.createCustomProblem(body);
          store.addAuditLog(currentUser, '新建自定义题目', `${created.id} ${created.title}`);
          return sendJson(res, 201, { problem: created }, req);
        } catch (err) {
          return sendJson(res, 400, { error: err.message || '创建题目失败' }, req);
        }
      }

      const probMatch = /^\/api\/problems\/([A-Za-z0-9_-]+)$/.exec(pathname);
      if (probMatch) {
        const pid = probMatch[1].toUpperCase();
        if (req.method === 'GET') {
          const problem = store.getProblem(pid);
          if (!problem) return sendJson(res, 404, { error: '未找到该题目' }, req);
          const g = store.getGlobalProblemStatsMap().get(pid) || { total: 0, ac: 0 };
          const u = store.getUserStatsMap(currentUser?.id || null).get(pid) || { bestScore: -1, status: 'NONE' };
          const allIds = store.listProblems({}, null).map((p) => p.id);
          const idx = allIds.indexOf(pid);
          const hideSolutions = !store.getSettings().allowSolutions && currentUser?.role !== 'admin';
          return sendJson(
            res,
            200,
            {
              problem: {
                ...problem,
                solution: hideSolutions ? null : problem.solution,
                userStatus: u.status,
                bestScore: u.bestScore,
                submissionsCount: g.total,
                acceptedCount: g.ac,
                prevId: idx > 0 ? allIds[idx - 1] : null,
                nextId: idx >= 0 && idx < allIds.length - 1 ? allIds[idx + 1] : null
              }
            },
            req
          );
        }
        if (req.method === 'DELETE') {
          if (!currentUser || currentUser.role !== 'admin') {
            return sendJson(res, 403, { error: '仅管理员可删除自定义题目' }, req);
          }
          store.deleteCustomProblem(pid);
          store.addAuditLog(currentUser, '删除自定义题目', pid);
          return sendJson(res, 200, { ok: true }, req);
        }
      }

      // ---- Run Custom Code (Online IDE / Self-Test) ----
      if (req.method === 'POST' && pathname === '/api/run') {
        const rk = currentUser ? `run:${currentUser.id}` : `run:${getClientIp(req)}`;
        if (!checkRateLimit(rk, currentUser ? 30 : 80)) {
          return sendJson(res, 429, { error: '自测运行过于频繁，请稍后再试' }, req);
        }
        const body = await readJsonBody(req);
        const { language, code, stdin = '', enableO2 = false } = body;
        if (!code || !String(code).trim()) return sendJson(res, 400, { error: '代码不能为空' }, req);
        if (Buffer.byteLength(String(code), 'utf8') > MAX_CODE_BYTES) {
          return sendJson(res, 400, { error: '代码长度超出限制（最大 64KB）' }, req);
        }
        const result = await judgePool.run(() =>
          runCustomCode({ language, code: String(code), stdin: String(stdin), enableO2: Boolean(enableO2) })
        );
        return sendJson(res, 200, { result }, req);
      }

      // ---- Submit Code for Real Multi-Testcase Judging ----
      if (req.method === 'POST' && pathname === '/api/submit') {
        if (!currentUser) {
          return sendJson(res, 401, { error: '请先登录或注册账号后再提交评测（3 秒即可注册，独立保存个人 AC 进度）' }, req);
        }
        if (!checkRateLimit(`sub:${currentUser.id}`, 25)) {
          return sendJson(res, 429, { error: '提交过于频繁（每分钟最多 25 次），请稍后再试' }, req);
        }
        const body = await readJsonBody(req);
        const pid = String(body.problemId || '').trim().toUpperCase();
        const language = String(body.language || 'cpp17');
        const code = String(body.code || '');
        const enableO2 = Boolean(body.enableO2);
        const mockSessionId = body.mockSessionId ? String(body.mockSessionId) : null;

        const problem = store.getProblem(pid);
        if (!problem) return sendJson(res, 404, { error: '题目不存在' }, req);
        if (!code.trim()) return sendJson(res, 400, { error: '提交代码不能为空' }, req);
        if (Buffer.byteLength(code, 'utf8') > MAX_CODE_BYTES) {
          return sendJson(res, 400, { error: '代码长度超出限制（最大 64KB）' }, req);
        }
        const lang = LANG_MAP.get(language);
        if (!lang) return sendJson(res, 400, { error: '不支持的编程语言' }, req);
        if (!lang.available) return sendJson(res, 400, { error: `${lang.name} 未安装：${lang.version}` }, req);

        const { id, task } = judgePool.submit({
          userId: currentUser.id,
          username: currentUser.username,
          nickname: currentUser.nickname,
          problemId: problem.id,
          problemTitle: problem.title,
          language,
          languageName: lang.shortName,
          enableO2: lang.supportsO2 ? enableO2 : false,
          code,
          codeLength: Buffer.byteLength(code, 'utf8'),
          mockSessionId
        });
        if (searchParams.get('async') === '1') {
          return sendJson(res, 202, { recordId: id, ...judgePool.progress(id) }, req,
            { Location: '/api/submissions/' + id });
        }
        // Existing clients still receive the final verdict.
        return sendJson(res, 200, { submission: await task }, req);
      }

      const progress = /^\/api\/submissions\/(R[0-9]+)\/status$/.exec(pathname);
      if (req.method === 'GET' && progress) {
        const info = judgePool.progress(progress[1]);
        if (!info) return sendJson(res, 404, { error: '评测记录不存在' }, req);
        return sendJson(res, 200, { recordId: progress[1], ...info }, req);
      }

      // ---- Submissions List & Detail (with source code privacy) ----
      if (req.method === 'GET' && pathname === '/api/submissions') {
        const onlyMine = searchParams.get('mine') === '1';
        const items = store.listSubmissions({
          userId: onlyMine ? (currentUser?.id || '__none__') : null,
          username: searchParams.get('username') || '',
          problemId: searchParams.get('problemId') || '',
          status: searchParams.get('status') || 'all',
          language: searchParams.get('language') || 'all'
        });
        return sendJson(res, 200, { submissions: items }, req);
      }

      const subMatch = /^\/api\/submissions\/([A-Za-z0-9_-]+)$/.exec(pathname);
      if (req.method === 'GET' && subMatch) {
        const sub = store.getSubmission(subMatch[1]);
        if (!sub) return sendJson(res, 404, { error: '评测记录不存在' }, req);
        if (sub.status === 'QUEUED') Object.assign(sub, judgePool.progress(sub.id));
        const allowOthers = store.getSettings().allowViewOthersCode;
        const canViewCode = Boolean(
          allowOthers || (currentUser && (currentUser.id === sub.userId || currentUser.role === 'admin'))
        );
        const safeSub = {
          ...sub,
          canViewCode,
          code: canViewCode ? sub.code : null,
          compileOutput: canViewCode ? sub.compileOutput : (sub.status === 'CE' ? '编译错误（仅提交者本人与管理员可查看详细报错）' : '')
        };
        return sendJson(res, 200, { submission: safeSub }, req);
      }

      // ---- Per-User Mock Exams ----
      const mockStartMatch = /^\/api\/mocks\/([A-Za-z0-9_-]+)\/start$/.exec(pathname);
      if (req.method === 'POST' && mockStartMatch) {
        if (!currentUser) return sendJson(res, 401, { error: '请先登录后再开启个人限时模拟赛' }, req);
        const session = store.startMockSession(mockStartMatch[1], currentUser);
        return sendJson(res, 201, { session }, req);
      }

      const mockFinishMatch = /^\/api\/mock-sessions\/([A-Za-z0-9_-]+)\/finish$/.exec(pathname);
      if (req.method === 'POST' && mockFinishMatch) {
        if (!currentUser) return sendJson(res, 401, { error: '请先登录' }, req);
        const session = store.finishMockSession(mockFinishMatch[1], currentUser.id);
        return sendJson(res, 200, { session }, req);
      }

      if (req.method === 'POST' && pathname === '/api/reset-progress') {
        if (!currentUser) return sendJson(res, 401, { error: '请先登录' }, req);
        store.resetUserProgress(currentUser.id);
        return sendJson(res, 200, { ok: true }, req);
      }

      return sendJson(res, 404, { error: 'API 接口不存在' }, req);
    }

    serveStatic(res, pathname, req);
  } catch (err) {
    if (err.statusCode === 429) return sendJson(res, 429, { error: err.message }, req, { 'Retry-After': '3' });
    if (err.statusCode === 409) return sendJson(res, 409, { error: err.message }, req);
    console.error('[Server Error]', err);
    sendJson(res, 500, { error: err.code?.startsWith('ERR_SQLITE') ? '数据写入失败，请联系管理员' : err.message || '服务器内部错误' }, req);
  }
});

server.listen(PORT, HOST, () => {
  judgePool.recover();
  console.log(`FSU Multi-User OJ Server running at http://${HOST}:${PORT}`);
  console.log(`Loaded ${store.problems.size} problems (B2001-B2100), judge concurrency=${JUDGE_CONCURRENCY}.`);
  console.log(
    'Available languages:',
    LANGUAGES.filter((l) => l.available)
      .map((l) => l.name)
      .join(', ')
  );
});
