#!/usr/bin/env node
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const store = require('./store');
const { LANGUAGES, LANG_MAP, judgeSubmission, runCustomCode } = require('./judge');

const PORT = Number(process.env.PORT) || 3200;
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_MODE = process.env.PUBLIC_MODE === '1';
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const MAX_CODE_BYTES = 64 * 1024;

// Simple sliding-window rate limiter per client IP for code execution endpoints
const rateBuckets = new Map();
function checkRateLimit(req, maxPerMinute = 20) {
  const ip =
    (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'local';
  const now = Date.now();
  const windowStart = now - 60000;
  const list = (rateBuckets.get(ip) || []).filter((ts) => ts > windowStart);
  if (list.length >= maxPerMinute) {
    rateBuckets.set(ip, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(ip, list);
  return true;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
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

function serveStatic(res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const fullPath = path.normalize(path.join(PUBLIC_DIR, safePath));
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
    const ext = path.extname(fullPath);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=60'
    });
    fs.createReadStream(fullPath).pipe(res);
    return;
  }
  // SPA fallback
  const idx = path.join(PUBLIC_DIR, 'index.html');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  fs.createReadStream(idx).pipe(res);
}

// Simple concurrency queue so local CPU is never overloaded by simultaneous judge runs
let judgeChain = Promise.resolve();
function enqueueJudge(fn) {
  const next = judgeChain.then(fn, fn);
  judgeChain = next.catch(() => {});
  return next;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const { pathname, searchParams } = parsedUrl;

  try {
    if (req.method === 'GET' && pathname === '/healthz') {
      return sendJson(res, 200, { ok: true, problems: store.problems.size });
    }

    if (pathname.startsWith('/api/')) {
      if (req.method === 'GET' && pathname === '/api/bootstrap') {
        const statsMap = store.getStatsMap();
        let solvedCount = 0;
        let triedCount = 0;
        for (const st of statsMap.values()) {
          if (st.status === 'AC') solvedCount++;
          else if (st.status === 'TRY') triedCount++;
        }
        const listsWithProgress = store.trainingLists.map((l) => {
          const solved = l.problemIds.filter((pid) => statsMap.get(pid)?.status === 'AC').length;
          return { ...l, solvedCount: solved, totalCount: l.problemIds.length };
        });
        return sendJson(res, 200, {
          siteName: '佛山大学复试机试 · 仿洛谷入门评测系统',
          totalProblems: store.problems.size,
          solvedCount,
          triedCount,
          totalSubmissions: store.submissions.length,
          languages: LANGUAGES,
          tags: store.getAllTags(),
          trainingLists: listsWithProgress,
          mockExams: store.mockExams,
          mockSessions: store.mockSessions.slice(0, 15)
        });
      }

      if (req.method === 'GET' && pathname === '/api/problems') {
        const items = store.listProblems({
          q: searchParams.get('q') || '',
          listId: searchParams.get('listId') || 'all',
          difficulty: searchParams.get('difficulty') || 'all',
          tag: searchParams.get('tag') || 'all',
          status: searchParams.get('status') || 'all'
        });
        return sendJson(res, 200, { problems: items, total: items.length });
      }

      if (req.method === 'POST' && pathname === '/api/problems') {
        const body = await readJsonBody(req);
        const created = store.createCustomProblem(body);
        return sendJson(res, 201, { problem: created });
      }

      const probMatch = /^\/api\/problems\/([A-Za-z0-9_-]+)$/.exec(pathname);
      if (probMatch) {
        const pid = probMatch[1].toUpperCase();
        if (req.method === 'GET') {
          const problem = store.getProblem(pid);
          if (!problem) return sendJson(res, 404, { error: '未找到该题目' });
          const st = store.getStatsMap().get(pid) || { total: 0, ac: 0, bestScore: -1, status: 'NONE' };
          const allIds = store.listProblems().map((p) => p.id);
          const idx = allIds.indexOf(pid);
          return sendJson(res, 200, {
            problem: {
              ...problem,
              userStatus: st.status,
              bestScore: st.bestScore,
              submissionsCount: st.total,
              acceptedCount: st.ac,
              prevId: idx > 0 ? allIds[idx - 1] : null,
              nextId: idx >= 0 && idx < allIds.length - 1 ? allIds[idx + 1] : null
            }
          });
        }
        if (req.method === 'DELETE') {
          store.deleteCustomProblem(pid);
          return sendJson(res, 200, { ok: true });
        }
      }

      const tdMatch = /^\/api\/problems\/([A-Za-z0-9_-]+)\/testdata\/(\d+)$/.exec(pathname);
      if (req.method === 'GET' && tdMatch) {
        const pid = tdMatch[1].toUpperCase();
        const cid = tdMatch[2];
        const tdDir = store.getProblemTestdataDir(pid);
        const inPath = path.join(tdDir, `${cid}.in`);
        const outPath = path.join(tdDir, `${cid}.out`);
        if (!fs.existsSync(inPath)) return sendJson(res, 404, { error: '测试点不存在' });
        const readSmall = (p) => {
          const txt = fs.readFileSync(p, 'utf8');
          return txt.length > 8000 ? `${txt.slice(0, 8000)}\n...(已截断，共 ${txt.length} 字符)` : txt;
        };
        return sendJson(res, 200, {
          caseId: Number(cid),
          input: readSmall(inPath),
          output: fs.existsSync(outPath) ? readSmall(outPath) : ''
        });
      }

      if (req.method === 'POST' && pathname === '/api/run') {
        if (PUBLIC_MODE && !checkRateLimit(req, 25)) {
          return sendJson(res, 429, { error: '请求过于频繁，请稍后再试' });
        }
        const body = await readJsonBody(req);
        const { language, code, stdin = '', enableO2 = false } = body;
        if (!code || !String(code).trim()) {
          return sendJson(res, 400, { error: '代码不能为空' });
        }
        if (Buffer.byteLength(String(code), 'utf8') > MAX_CODE_BYTES) {
          return sendJson(res, 400, { error: '代码长度超出限制（最大 64KB）' });
        }
        const result = await enqueueJudge(() =>
          runCustomCode({ language, code: String(code), stdin: String(stdin), enableO2: Boolean(enableO2) })
        );
        return sendJson(res, 200, { result });
      }

      if (req.method === 'POST' && pathname === '/api/submit') {
        if (PUBLIC_MODE && !checkRateLimit(req, 20)) {
          return sendJson(res, 429, { error: '提交过于频繁，请稍后再试' });
        }
        const body = await readJsonBody(req);
        const pid = String(body.problemId || '').trim().toUpperCase();
        const language = String(body.language || 'cpp17');
        const code = String(body.code || '');
        const enableO2 = Boolean(body.enableO2);
        const mockSessionId = body.mockSessionId || null;

        const problem = store.getProblem(pid);
        if (!problem) return sendJson(res, 404, { error: '题目不存在' });
        if (!code.trim()) return sendJson(res, 400, { error: '提交代码不能为空' });
        if (Buffer.byteLength(code, 'utf8') > MAX_CODE_BYTES) {
          return sendJson(res, 400, { error: '代码长度超出限制（最大 64KB）' });
        }
        const lang = LANG_MAP.get(language);
        if (!lang) return sendJson(res, 400, { error: '不支持的编程语言' });
        if (!lang.available) return sendJson(res, 400, { error: `${lang.name} 未安装：${lang.version}` });

        const tdDir = store.getProblemTestdataDir(pid);
        const judgeResult = await enqueueJudge(() =>
          judgeSubmission({ problem, testdataDir: tdDir, language, code, enableO2 })
        );

        const record = store.addSubmission({
          problemId: problem.id,
          problemTitle: problem.title,
          language,
          languageName: lang.shortName,
          enableO2: lang.supportsO2 ? enableO2 : false,
          code,
          codeLength: Buffer.byteLength(code, 'utf8'),
          mockSessionId,
          ...judgeResult
        });
        return sendJson(res, 200, { submission: record });
      }

      if (req.method === 'GET' && pathname === '/api/submissions') {
        const items = store.listSubmissions({
          problemId: searchParams.get('problemId') || '',
          status: searchParams.get('status') || 'all',
          language: searchParams.get('language') || 'all'
        });
        return sendJson(res, 200, { submissions: items });
      }

      const subMatch = /^\/api\/submissions\/([A-Za-z0-9_-]+)$/.exec(pathname);
      if (req.method === 'GET' && subMatch) {
        const sub = store.getSubmission(subMatch[1]);
        if (!sub) return sendJson(res, 404, { error: '评测记录不存在' });
        return sendJson(res, 200, { submission: sub });
      }

      const mockStartMatch = /^\/api\/mocks\/([A-Za-z0-9_-]+)\/start$/.exec(pathname);
      if (req.method === 'POST' && mockStartMatch) {
        const session = store.startMockSession(mockStartMatch[1]);
        return sendJson(res, 201, { session });
      }

      const mockFinishMatch = /^\/api\/mock-sessions\/([A-Za-z0-9_-]+)\/finish$/.exec(pathname);
      if (req.method === 'POST' && mockFinishMatch) {
        const session = store.finishMockSession(mockFinishMatch[1]);
        return sendJson(res, 200, { session });
      }

      if (req.method === 'POST' && pathname === '/api/reset-progress') {
        if (PUBLIC_MODE) {
          return sendJson(res, 403, { error: '公网在线版已关闭全局清空记录功能' });
        }
        store.resetProgress();
        return sendJson(res, 200, { ok: true });
      }

      return sendJson(res, 404, { error: 'API 接口不存在' });
    }

    serveStatic(res, pathname);
  } catch (err) {
    console.error('[Server Error]', err);
    sendJson(res, 500, { error: err.message || '服务器内部错误' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`FSU Luogu-Style OJ Server running at http://${HOST}:${PORT}`);
  console.log(`Loaded ${store.problems.size} problems (B2001-B2100).`);
  console.log(
    'Available languages:',
    LANGUAGES.filter((l) => l.available)
      .map((l) => l.name)
      .join(', ')
  );
});
