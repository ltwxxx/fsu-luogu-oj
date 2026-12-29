const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const PROBLEMS_DIR = path.join(ROOT, 'data', 'problems');
const STORE_DIR = path.join(ROOT, 'data', 'store');
const USERS_FILE = path.join(STORE_DIR, 'users.json');
const SUBMISSIONS_FILE = path.join(STORE_DIR, 'submissions.json');
const MOCK_SESSIONS_FILE = path.join(STORE_DIR, 'mock_sessions.json');
const TRAINING_LISTS_FILE = path.join(STORE_DIR, 'training_lists.json');
const MOCK_EXAMS_FILE = path.join(STORE_DIR, 'mock_exams.json');
const AUTH_SECRET_FILE = path.join(STORE_DIR, '.auth_secret');

fs.mkdirSync(PROBLEMS_DIR, { recursive: true });
fs.mkdirSync(STORE_DIR, { recursive: true });

function getOrCreateSecret() {
  try {
    if (fs.existsSync(AUTH_SECRET_FILE)) {
      const s = fs.readFileSync(AUTH_SECRET_FILE, 'utf8').trim();
      if (s.length >= 32) return s;
    }
  } catch {}
  const fresh = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(AUTH_SECRET_FILE, fresh, { mode: 0o600 });
  } catch {}
  return fresh;
}

const AUTH_SECRET = process.env.OJ_AUTH_SECRET || getOrCreateSecret();

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

let writeSeq = 0;
function writeJsonAtomic(filePath, data) {
  const tmp = `${filePath}.${process.pid}.${++writeSeq}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function problemIdSortKey(id) {
  const m = /^([A-Za-z]+)(\d+)$/.exec(id);
  if (!m) return [id, 0];
  return [m[1], parseInt(m[2], 10)];
}

function compareProblemId(a, b) {
  const [pa, na] = problemIdSortKey(a);
  const [pb, nb] = problemIdSortKey(b);
  if (pa !== pb) return pa.localeCompare(pb);
  return na - nb;
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 32).toString('hex');
}

function signToken(payloadObj) {
  const data = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const obj = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (obj.exp && Date.now() > obj.exp) return null;
    return obj;
  } catch {
    return null;
  }
}

class Store {
  constructor() {
    this.problems = new Map();
    this.trainingLists = [];
    this.mockExams = [];
    this.users = [];
    this.submissions = [];
    this.mockSessions = [];
    this.nextRecordId = 100001;
    this.reload();
  }

  reload() {
    this.problems.clear();
    if (fs.existsSync(PROBLEMS_DIR)) {
      const dirs = fs.readdirSync(PROBLEMS_DIR).sort(compareProblemId);
      for (const id of dirs) {
        const metaPath = path.join(PROBLEMS_DIR, id, 'meta.json');
        if (!fs.existsSync(metaPath)) continue;
        try {
          const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
          // Keep built-in problem provenance on disk, out of the public API.
          if (!meta.isCustom) {
            delete meta.source;
            delete meta.luoguUrl;
          }
          this.problems.set(meta.id, meta);
        } catch {}
      }
    }
    this.trainingLists = readJsonSafe(TRAINING_LISTS_FILE, []);
    this.mockExams = readJsonSafe(MOCK_EXAMS_FILE, []);
    this.users = readJsonSafe(USERS_FILE, []);
    this.submissions = readJsonSafe(SUBMISSIONS_FILE, []);
    this.mockSessions = readJsonSafe(MOCK_SESSIONS_FILE, []);
    const maxId = this.submissions.reduce((m, s) => Math.max(m, Number(s.recordNum || 0)), 100000);
    this.nextRecordId = maxId + 1;
  }

  // ==================== Auth & Users ====================
  sanitizeUser(u) {
    if (!u) return null;
    return {
      id: u.id,
      username: u.username,
      nickname: u.nickname || u.username,
      role: u.role || 'student',
      createdAt: u.createdAt
    };
  }

  registerUser({ username, nickname, password }) {
    const uname = String(username || '').trim();
    const nick = String(nickname || uname).trim().slice(0, 24) || uname;
    const pwd = String(password || '');

    if (!/^[\u4e00-\u9fa5A-Za-z0-9_.-]{2,20}$/.test(uname)) {
      throw new Error('用户名需为 2-20 位中英文、数字或下划线');
    }
    if (pwd.length < 4 || pwd.length > 64) {
      throw new Error('密码长度需在 4-64 位之间');
    }
    if (this.users.some((u) => u.username.toLowerCase() === uname.toLowerCase())) {
      throw new Error('该用户名已被注册，请直接登录或更换用户名');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const user = {
      id: `U${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`,
      username: uname,
      nickname: nick,
      role: this.users.length === 0 ? 'admin' : 'student',
      salt,
      passwordHash: hashPassword(pwd, salt),
      createdAt: new Date().toISOString()
    };
    this.users.push(user);
    writeJsonAtomic(USERS_FILE, this.users);
    return { user: this.sanitizeUser(user), token: this.issueUserToken(user) };
  }

  loginUser({ username, password }) {
    const uname = String(username || '').trim();
    const pwd = String(password || '');
    const user = this.users.find((u) => u.username.toLowerCase() === uname.toLowerCase());
    if (!user) throw new Error('用户名不存在');
    const h = hashPassword(pwd, user.salt);
    const a = Buffer.from(h);
    const b = Buffer.from(user.passwordHash);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new Error('密码错误');
    }
    return { user: this.sanitizeUser(user), token: this.issueUserToken(user) };
  }

  issueUserToken(user) {
    return signToken({
      uid: user.id,
      exp: Date.now() + 30 * 24 * 3600 * 1000
    });
  }

  getUserFromToken(token) {
    const payload = verifyToken(token);
    if (!payload?.uid) return null;
    const u = this.users.find((x) => x.id === payload.uid);
    return this.sanitizeUser(u);
  }

  // ==================== Problems & Isolated Stats ====================
  getProblem(id) {
    return this.problems.get(id) || null;
  }

  getProblemTestdataDir(id) {
    return path.join(PROBLEMS_DIR, id, 'testdata');
  }

  getGlobalProblemStatsMap() {
    const map = new Map();
    for (const id of this.problems.keys()) {
      map.set(id, { total: 0, ac: 0 });
    }
    for (const sub of this.submissions) {
      const st = map.get(sub.problemId);
      if (!st) continue;
      st.total++;
      if (sub.status === 'AC') st.ac++;
    }
    return map;
  }

  getUserStatsMap(userId) {
    const map = new Map();
    for (const id of this.problems.keys()) {
      map.set(id, { total: 0, ac: 0, bestScore: -1, status: 'NONE' });
    }
    if (!userId) return map;
    for (const sub of this.submissions) {
      if (sub.userId !== userId) continue;
      const st = map.get(sub.problemId);
      if (!st) continue;
      st.total++;
      if (sub.status === 'AC') {
        st.ac++;
        st.status = 'AC';
      } else if (st.status !== 'AC') {
        st.status = 'TRY';
      }
      if (typeof sub.score === 'number' && sub.score > st.bestScore) {
        st.bestScore = sub.score;
      }
    }
    return map;
  }

  listProblems(filters = {}, userId = null) {
    const globalStats = this.getGlobalProblemStatsMap();
    const userStats = this.getUserStatsMap(userId);
    const listLookup = new Map(this.trainingLists.map((l) => [l.id, new Set(l.problemIds)]));

    let items = Array.from(this.problems.values()).map((p) => {
      const g = globalStats.get(p.id) || { total: 0, ac: 0 };
      const u = userStats.get(p.id) || { bestScore: -1, status: 'NONE' };
      return {
        id: p.id,
        title: p.title,
        listId: p.listId,
        difficulty: p.difficulty,
        tags: p.tags || [],
        timeLimitMs: p.timeLimitMs,
        memoryLimitMb: p.memoryLimitMb,
        testCaseCount: p.testCaseCount,
        userStatus: u.status,
        bestScore: u.bestScore,
        submissionsCount: g.total,
        acceptedCount: g.ac
      };
    });

    items.sort((a, b) => compareProblemId(a.id, b.id));

    if (filters.listId && filters.listId !== 'all') {
      const idSet = listLookup.get(filters.listId);
      if (idSet) items = items.filter((p) => idSet.has(p.id));
    }
    if (filters.difficulty && filters.difficulty !== 'all') {
      items = items.filter((p) => p.difficulty === filters.difficulty);
    }
    if (filters.tag && filters.tag !== 'all') {
      items = items.filter((p) => p.tags.includes(filters.tag));
    }
    if (filters.status && filters.status !== 'all') {
      items = items.filter((p) => p.userStatus === filters.status);
    }
    if (filters.q) {
      const q = filters.q.trim().toLowerCase();
      items = items.filter(
        (p) =>
          p.id.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return items;
  }

  getAllTags() {
    const counts = new Map();
    for (const p of this.problems.values()) {
      for (const t of p.tags || []) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }

  // ==================== Leaderboard (过题排行榜) ====================
  getLeaderboard() {
    const userRows = new Map();
    for (const u of this.users) {
      userRows.set(u.id, {
        userId: u.id,
        username: u.username,
        nickname: u.nickname || u.username,
        role: u.role || 'student',
        bestPerProblem: new Map(),
        acProblems: new Set(),
        totalSubmissions: 0,
        acSubmissions: 0,
        lastActiveAt: u.createdAt,
        lastAcAt: null,
        bestMockScore: 0
      });
    }

    for (const sub of this.submissions) {
      const row = userRows.get(sub.userId);
      if (!row) continue;
      row.totalSubmissions++;
      if (sub.createdAt > row.lastActiveAt) row.lastActiveAt = sub.createdAt;
      const prev = row.bestPerProblem.get(sub.problemId) ?? -1;
      if ((sub.score || 0) > prev) row.bestPerProblem.set(sub.problemId, sub.score || 0);
      if (sub.status === 'AC') {
        row.acSubmissions++;
        row.acProblems.add(sub.problemId);
        if (!row.lastAcAt || sub.createdAt > row.lastAcAt) row.lastAcAt = sub.createdAt;
      }
    }

    for (const sess of this.mockSessions) {
      const row = userRows.get(sess.userId);
      if (!row) continue;
      const tot = (sess.problemIds || []).reduce((acc, pid) => acc + (sess.scores?.[pid]?.score || 0), 0);
      if (tot > row.bestMockScore) row.bestMockScore = tot;
    }

    const list = Array.from(userRows.values()).map((r) => {
      let totalBestScore = 0;
      for (const sc of r.bestPerProblem.values()) totalBestScore += sc;
      const acRate = r.totalSubmissions > 0 ? Math.round((r.acSubmissions / r.totalSubmissions) * 100) : 0;
      return {
        userId: r.userId,
        username: r.username,
        nickname: r.nickname,
        role: r.role,
        solvedCount: r.acProblems.size,
        totalBestScore,
        totalSubmissions: r.totalSubmissions,
        acSubmissions: r.acSubmissions,
        acRate,
        bestMockScore: r.bestMockScore,
        lastActiveAt: r.lastActiveAt,
        lastAcAt: r.lastAcAt
      };
    });

    list.sort((a, b) => {
      if (b.solvedCount !== a.solvedCount) return b.solvedCount - a.solvedCount;
      if (b.totalBestScore !== a.totalBestScore) return b.totalBestScore - a.totalBestScore;
      if (b.acRate !== a.acRate) return b.acRate - a.acRate;
      if (a.lastAcAt && b.lastAcAt) return a.lastAcAt.localeCompare(b.lastAcAt);
      return a.username.localeCompare(b.username);
    });

    return list.map((item, idx) => ({ rank: idx + 1, ...item }));
  }

  // ==================== Submissions ====================
  addSubmission(sub) {
    const recordNum = this.nextRecordId++;
    const full = {
      id: `R${recordNum}`,
      recordNum,
      createdAt: new Date().toISOString(),
      ...sub
    };
    this.submissions.unshift(full);
    if (this.submissions.length > 3000) {
      this.submissions = this.submissions.slice(0, 3000);
    }
    writeJsonAtomic(SUBMISSIONS_FILE, this.submissions);

    // If submitted inside an active mock session owned by this user, record best score
    if (full.mockSessionId) {
      const sess = this.mockSessions.find((s) => s.id === full.mockSessionId && s.userId === full.userId);
      if (sess && !sess.finishedAt) {
        const prev = sess.scores[full.problemId] || { score: 0, status: 'NONE', recordId: null };
        if (full.score >= prev.score) {
          sess.scores[full.problemId] = {
            score: full.score,
            status: full.status,
            recordId: full.id,
            timeMs: full.totalTimeMs
          };
        }
        writeJsonAtomic(MOCK_SESSIONS_FILE, this.mockSessions);
      }
    }
    return full;
  }

  getSubmission(id) {
    return this.submissions.find((s) => s.id === id) || null;
  }

  listSubmissions(filters = {}) {
    let list = this.submissions;
    if (filters.userId) {
      list = list.filter((s) => s.userId === filters.userId);
    }
    if (filters.username) {
      const q = filters.username.trim().toLowerCase();
      list = list.filter(
        (s) =>
          (s.username || '').toLowerCase().includes(q) ||
          (s.nickname || '').toLowerCase().includes(q)
      );
    }
    if (filters.problemId) {
      const pid = filters.problemId.trim().toUpperCase();
      list = list.filter((s) => s.problemId.toUpperCase().includes(pid));
    }
    if (filters.status && filters.status !== 'all') {
      list = list.filter((s) => s.status === filters.status);
    }
    if (filters.language && filters.language !== 'all') {
      list = list.filter((s) => s.language === filters.language);
    }
    return list.slice(0, 120).map((s) => ({
      id: s.id,
      userId: s.userId || null,
      username: s.username || '游客',
      nickname: s.nickname || s.username || '游客',
      problemId: s.problemId,
      problemTitle: s.problemTitle,
      language: s.language,
      languageName: s.languageName,
      enableO2: s.enableO2,
      status: s.status,
      score: s.score,
      totalTimeMs: s.totalTimeMs,
      maxMemoryKb: s.maxMemoryKb,
      codeLength: s.codeLength,
      passedCount: s.passedCount,
      totalCases: s.totalCases,
      createdAt: s.createdAt
    }));
  }

  // ==================== Custom Problems ====================
  createCustomProblem(payload) {
    const id = String(payload.id || '').trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_-]{1,15}$/.test(id)) {
      throw new Error('题号格式不合法（示例：B2101 或 FSU01）');
    }
    const title = String(payload.title || '').trim();
    if (!title) throw new Error('题目名称不能为空');

    const testCases = Array.isArray(payload.testCases) ? payload.testCases : [];
    if (testCases.length === 0) throw new Error('至少需要提供 1 组测试点（输入与期望输出）');

    const pDir = path.join(PROBLEMS_DIR, id);
    const tdDir = path.join(pDir, 'testdata');
    fs.rmSync(tdDir, { recursive: true, force: true });
    fs.mkdirSync(tdDir, { recursive: true });

    testCases.forEach((tc, idx) => {
      const inStr = String(tc.input ?? '');
      const outStr = String(tc.output ?? '');
      fs.writeFileSync(path.join(tdDir, `${idx + 1}.in`), inStr.endsWith('\n') || inStr === '' ? inStr : `${inStr}\n`, 'utf8');
      fs.writeFileSync(path.join(tdDir, `${idx + 1}.out`), outStr.endsWith('\n') ? outStr : `${outStr}\n`, 'utf8');
    });

    const samples = Array.isArray(payload.samples) && payload.samples.length > 0
      ? payload.samples
      : [{ input: String(testCases[0].input ?? ''), output: String(testCases[0].output ?? '') }];

    const meta = {
      id,
      title,
      listId: payload.listId || 'custom',
      difficulty: payload.difficulty || '入门',
      tags: Array.isArray(payload.tags) ? payload.tags : ['自定义题目'],
      timeLimitMs: Math.max(200, Math.min(10000, Number(payload.timeLimitMs) || 1000)),
      memoryLimitMb: Math.max(32, Math.min(512, Number(payload.memoryLimitMb) || 128)),
      checker: payload.checker === 'float_tokens' ? 'float_tokens' : 'standard',
      eps: payload.checker === 'float_tokens' ? Number(payload.eps) || 1e-4 : null,
      background: String(payload.background || ''),
      description: String(payload.description || ''),
      inputFormat: String(payload.inputFormat || ''),
      outputFormat: String(payload.outputFormat || ''),
      samples,
      hint: String(payload.hint || ''),
      solution: payload.solution || { approach: '自定义题目暂无内置题解。', cpp: '', python: '' },
      testCaseCount: testCases.length,
      source: '自定义导入题目',
      isCustom: true,
      createdAt: new Date().toISOString()
    };

    fs.writeFileSync(path.join(pDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
    this.problems.set(id, meta);
    return meta;
  }

  deleteCustomProblem(id) {
    const p = this.problems.get(id);
    if (!p) throw new Error('题目不存在');
    if (!p.isCustom) throw new Error('内置入门题库题目不可删除');
    fs.rmSync(path.join(PROBLEMS_DIR, id), { recursive: true, force: true });
    this.problems.delete(id);
  }

  // ==================== Per-User Mock Sessions ====================
  getUserMockSessions(userId) {
    if (!userId) return [];
    return this.mockSessions.filter((s) => s.userId === userId).slice(0, 20);
  }

  startMockSession(examId, user) {
    const exam = this.mockExams.find((m) => m.id === examId);
    if (!exam) throw new Error('模拟卷不存在');
    const session = {
      id: `M${Date.now()}${crypto.randomBytes(2).toString('hex')}`,
      userId: user.id,
      username: user.username,
      examId: exam.id,
      examTitle: exam.title,
      startedAt: new Date().toISOString(),
      endsAt: new Date(Date.now() + exam.durationMinutes * 60 * 1000).toISOString(),
      finishedAt: null,
      problemIds: exam.problemIds,
      scores: {}
    };
    this.mockSessions.unshift(session);
    if (this.mockSessions.length > 500) this.mockSessions = this.mockSessions.slice(0, 500);
    writeJsonAtomic(MOCK_SESSIONS_FILE, this.mockSessions);
    return session;
  }

  finishMockSession(sessionId, userId) {
    const sess = this.mockSessions.find((s) => s.id === sessionId && s.userId === userId);
    if (!sess) throw new Error('模拟场次不存在或无权操作');
    if (!sess.finishedAt) {
      sess.finishedAt = new Date().toISOString();
      writeJsonAtomic(MOCK_SESSIONS_FILE, this.mockSessions);
    }
    return sess;
  }

  resetUserProgress(userId) {
    if (!userId) return;
    this.submissions = this.submissions.filter((s) => s.userId !== userId);
    this.mockSessions = this.mockSessions.filter((s) => s.userId !== userId);
    writeJsonAtomic(SUBMISSIONS_FILE, this.submissions);
    writeJsonAtomic(MOCK_SESSIONS_FILE, this.mockSessions);
  }
}

module.exports = new Store();
