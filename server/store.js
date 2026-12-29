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
const SETTINGS_FILE = path.join(STORE_DIR, 'settings.json');
const AUDIT_LOGS_FILE = path.join(STORE_DIR, 'audit_logs.json');
const AUTH_SECRET_FILE = path.join(STORE_DIR, '.auth_secret');

const DEFAULT_SETTINGS = {
  announcement: '',
  allowRegistration: true,
  allowSolutions: true,
  allowViewOthersCode: false
};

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
    this.settings = { ...DEFAULT_SETTINGS };
    this.auditLogs = [];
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
    this.settings = { ...DEFAULT_SETTINGS, ...readJsonSafe(SETTINGS_FILE, {}) };
    this.auditLogs = readJsonSafe(AUDIT_LOGS_FILE, []);
    const maxId = this.submissions.reduce((m, s) => Math.max(m, Number(s.recordNum || 0)), 100000);
    this.nextRecordId = maxId + 1;
  }

  // ==================== Settings & Audit Log ====================
  getSettings() {
    return { ...this.settings };
  }

  updateSettings(patch, adminUser) {
    if (typeof patch.announcement === 'string') {
      this.settings.announcement = patch.announcement.trim().slice(0, 300);
    }
    if (typeof patch.allowRegistration === 'boolean') {
      this.settings.allowRegistration = patch.allowRegistration;
    }
    if (typeof patch.allowSolutions === 'boolean') {
      this.settings.allowSolutions = patch.allowSolutions;
    }
    if (typeof patch.allowViewOthersCode === 'boolean') {
      this.settings.allowViewOthersCode = patch.allowViewOthersCode;
    }
    writeJsonAtomic(SETTINGS_FILE, this.settings);
    this.addAuditLog(adminUser, '更新系统设置', JSON.stringify(this.settings));
    return this.getSettings();
  }

  addAuditLog(actor, action, detail = '') {
    const entry = {
      id: `A${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}`,
      actorId: actor?.id || 'system',
      actorName: actor?.nickname || actor?.username || 'system',
      action: String(action || ''),
      detail: String(detail || '').slice(0, 500),
      createdAt: new Date().toISOString()
    };
    this.auditLogs.unshift(entry);
    if (this.auditLogs.length > 200) this.auditLogs = this.auditLogs.slice(0, 200);
    writeJsonAtomic(AUDIT_LOGS_FILE, this.auditLogs);
    return entry;
  }

  getAuditLogs(limit = 100) {
    return this.auditLogs.slice(0, limit);
  }

  // ==================== Auth & Users ====================
  sanitizeUser(u) {
    if (!u) return null;
    return {
      id: u.id,
      username: u.username,
      nickname: u.nickname || u.username,
      role: u.role || 'student',
      disabled: Boolean(u.disabled),
      createdAt: u.createdAt
    };
  }

  registerUser({ username, nickname, password }, opts = {}) {
    if (!opts.bypassGate && this.users.length > 0 && !this.settings.allowRegistration) {
      throw new Error('管理员当前已关闭自助注册，请联系老师或管理员开通账号');
    }
    const uname = String(username || '').trim();
    const nick = String(nickname || uname).trim().slice(0, 32) || uname;
    const pwd = String(password || '');

    if (!/^[\u4e00-\u9fa5A-Za-z0-9_.@-]{2,64}$/.test(uname)) {
      throw new Error('用户名需为 2-64 位中英文、数字、邮箱或常用符号（_ . @ -）');
    }
    if (pwd.length < 4 || pwd.length > 64) {
      throw new Error('密码长度需在 4-64 位之间');
    }
    if (this.users.some((u) => u.username.toLowerCase() === uname.toLowerCase())) {
      throw new Error('该用户名已被注册，请直接登录或更换用户名');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const role = opts.role === 'admin' || this.users.length === 0 ? 'admin' : 'student';
    const user = {
      id: `U${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`,
      username: uname,
      nickname: nick,
      role,
      disabled: false,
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
    if (user.disabled) throw new Error('该账号已被管理员禁用，请联系管理员');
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
    if (!u || u.disabled) return null;
    return this.sanitizeUser(u);
  }

  // ---- Admin User Operations ----
  listUsersDetailed() {
    const lbMap = new Map(this.getLeaderboard().map((r) => [r.userId, r]));
    return this.users.map((u) => {
      const lb = lbMap.get(u.id);
      return {
        ...this.sanitizeUser(u),
        solvedCount: lb?.solvedCount || 0,
        totalBestScore: lb?.totalBestScore || 0,
        totalSubmissions: lb?.totalSubmissions || 0,
        acRate: lb?.acRate || 0,
        bestMockScore: lb?.bestMockScore || 0,
        lastActiveAt: lb?.lastActiveAt || u.createdAt
      };
    });
  }

  adminUpdateUser(targetId, patch, actor) {
    const user = this.users.find((u) => u.id === targetId);
    if (!user) throw new Error('用户不存在');
    if (typeof patch.nickname === 'string' && patch.nickname.trim()) {
      user.nickname = patch.nickname.trim().slice(0, 24);
    }
    if (patch.role === 'admin' || patch.role === 'student') {
      if (user.role === 'admin' && patch.role !== 'admin') {
        const activeAdmins = this.users.filter((u) => u.role === 'admin' && !u.disabled);
        if (activeAdmins.length <= 1) throw new Error('系统至少需保留一名启用状态的管理员');
      }
      user.role = patch.role;
    }
    if (typeof patch.disabled === 'boolean') {
      if (patch.disabled && user.id === actor.id) throw new Error('不能禁用当前正在使用的管理员账号');
      if (patch.disabled && user.role === 'admin') {
        const activeAdmins = this.users.filter((u) => u.role === 'admin' && !u.disabled);
        if (activeAdmins.length <= 1) throw new Error('系统至少需保留一名启用状态的管理员');
      }
      user.disabled = patch.disabled;
    }
    writeJsonAtomic(USERS_FILE, this.users);
    this.addAuditLog(actor, '修改用户', `${user.username} -> role=${user.role}, disabled=${user.disabled}`);
    return this.sanitizeUser(user);
  }

  adminResetPassword(targetId, newPassword, actor) {
    const user = this.users.find((u) => u.id === targetId);
    if (!user) throw new Error('用户不存在');
    const pwd = String(newPassword || '');
    if (pwd.length < 4 || pwd.length > 64) throw new Error('新密码长度需在 4-64 位之间');
    const salt = crypto.randomBytes(16).toString('hex');
    user.salt = salt;
    user.passwordHash = hashPassword(pwd, salt);
    writeJsonAtomic(USERS_FILE, this.users);
    this.addAuditLog(actor, '重置用户密码', `target=${user.username}`);
    return this.sanitizeUser(user);
  }

  adminDeleteUser(targetId, actor) {
    const idx = this.users.findIndex((u) => u.id === targetId);
    if (idx < 0) throw new Error('用户不存在');
    const user = this.users[idx];
    if (user.id === actor.id) throw new Error('不能删除当前登录的管理员账号');
    if (user.role === 'admin') {
      const activeAdmins = this.users.filter((u) => u.role === 'admin' && !u.disabled);
      if (activeAdmins.length <= 1) throw new Error('不能删除最后一个管理员');
    }
    this.users.splice(idx, 1);
    this.submissions = this.submissions.filter((s) => s.userId !== targetId);
    this.mockSessions = this.mockSessions.filter((s) => s.userId !== targetId);
    writeJsonAtomic(USERS_FILE, this.users);
    writeJsonAtomic(SUBMISSIONS_FILE, this.submissions);
    writeJsonAtomic(MOCK_SESSIONS_FILE, this.mockSessions);
    this.addAuditLog(actor, '删除用户', `username=${user.username}`);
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

  getProblemWithTestCases(id) {
    const p = this.problems.get(id);
    if (!p) return null;
    const tdDir = this.getProblemTestdataDir(id);
    const testCases = [];
    if (fs.existsSync(tdDir)) {
      const files = fs
        .readdirSync(tdDir)
        .filter((f) => /^\d+\.in$/.test(f))
        .map((f) => parseInt(f, 10))
        .sort((a, b) => a - b);
      for (const cid of files) {
        const inPath = path.join(tdDir, `${cid}.in`);
        const outPath = path.join(tdDir, `${cid}.out`);
        const inRaw = fs.readFileSync(inPath, 'utf8');
        const outRaw = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : '';
        testCases.push({
          id: cid,
          input: inRaw.length > 50000 ? inRaw.slice(0, 50000) : inRaw,
          output: outRaw.length > 50000 ? outRaw.slice(0, 50000) : outRaw,
          truncated: inRaw.length > 50000 || outRaw.length > 50000
        });
      }
    }
    return { ...p, testCases };
  }

  updateProblem(id, payload) {
    const existing = this.problems.get(id);
    if (!existing) throw new Error('题目不存在');

    const pDir = path.join(PROBLEMS_DIR, id);
    const tdDir = path.join(pDir, 'testdata');
    let tcCount = existing.testCaseCount;

    if (Array.isArray(payload.testCases) && payload.testCases.length > 0 && !payload.keepTestCases) {
      fs.rmSync(tdDir, { recursive: true, force: true });
      fs.mkdirSync(tdDir, { recursive: true });
      payload.testCases.forEach((tc, idx) => {
        const inStr = String(tc.input ?? '');
        const outStr = String(tc.output ?? '');
        fs.writeFileSync(path.join(tdDir, `${idx + 1}.in`), inStr.endsWith('\n') || inStr === '' ? inStr : `${inStr}\n`, 'utf8');
        fs.writeFileSync(path.join(tdDir, `${idx + 1}.out`), outStr.endsWith('\n') ? outStr : `${outStr}\n`, 'utf8');
      });
      tcCount = payload.testCases.length;
    }

    const updated = {
      ...existing,
      title: String(payload.title || existing.title).trim(),
      difficulty: payload.difficulty || existing.difficulty,
      tags: Array.isArray(payload.tags) ? payload.tags : existing.tags,
      timeLimitMs: Math.max(200, Math.min(10000, Number(payload.timeLimitMs) || existing.timeLimitMs)),
      memoryLimitMb: Math.max(32, Math.min(512, Number(payload.memoryLimitMb) || existing.memoryLimitMb)),
      checker: payload.checker === 'float_tokens' ? 'float_tokens' : 'standard',
      eps: payload.checker === 'float_tokens' ? Number(payload.eps) || 1e-4 : null,
      background: payload.background !== undefined ? String(payload.background) : existing.background,
      description: payload.description !== undefined ? String(payload.description) : existing.description,
      inputFormat: payload.inputFormat !== undefined ? String(payload.inputFormat) : existing.inputFormat,
      outputFormat: payload.outputFormat !== undefined ? String(payload.outputFormat) : existing.outputFormat,
      hint: payload.hint !== undefined ? String(payload.hint) : existing.hint,
      samples: Array.isArray(payload.samples) && payload.samples.length > 0 ? payload.samples : existing.samples,
      solution: payload.solution ? { ...existing.solution, ...payload.solution } : existing.solution,
      testCaseCount: tcCount,
      updatedAt: new Date().toISOString()
    };

    fs.writeFileSync(path.join(pDir, 'meta.json'), JSON.stringify(updated, null, 2), 'utf8');
    const publicCopy = { ...updated };
    if (!publicCopy.isCustom) {
      delete publicCopy.source;
      delete publicCopy.luoguUrl;
    }
    this.problems.set(id, publicCopy);
    return publicCopy;
  }

  // ---- Admin Mock Exam CRUD & All Sessions ----
  createMockExam(payload, actor) {
    const title = String(payload.title || '').trim();
    if (!title) throw new Error('模拟赛名称不能为空');
    const problemIds = Array.isArray(payload.problemIds)
      ? payload.problemIds.map((s) => String(s).trim().toUpperCase()).filter((pid) => this.problems.has(pid))
      : [];
    if (problemIds.length === 0) throw new Error('请至少选择 1 道有效题目');
    const exam = {
      id: `mock-${Date.now().toString(36)}`,
      title,
      durationMinutes: Math.max(10, Math.min(360, Number(payload.durationMinutes) || 120)),
      mode: 'IOI',
      difficulty: payload.difficulty || '入门',
      description: String(payload.description || '').trim() || '管理员创建的限时模拟考试',
      problemIds: Array.from(new Set(problemIds)),
      createdBy: actor?.username || 'admin',
      createdAt: new Date().toISOString()
    };
    this.mockExams.push(exam);
    writeJsonAtomic(MOCK_EXAMS_FILE, this.mockExams);
    this.addAuditLog(actor, '创建模拟赛', `${exam.title} (${exam.problemIds.join(',')})`);
    return exam;
  }

  deleteMockExam(id, actor) {
    const idx = this.mockExams.findIndex((m) => m.id === id);
    if (idx < 0) throw new Error('模拟赛不存在');
    const [removed] = this.mockExams.splice(idx, 1);
    writeJsonAtomic(MOCK_EXAMS_FILE, this.mockExams);
    this.addAuditLog(actor, '删除模拟赛', removed.title);
  }

  listAllMockSessions(limit = 200) {
    const userMap = new Map(this.users.map((u) => [u.id, u]));
    return this.mockSessions.slice(0, limit).map((s) => {
      const u = userMap.get(s.userId);
      const totalScore = (s.problemIds || []).reduce((acc, pid) => acc + (s.scores?.[pid]?.score || 0), 0);
      return {
        ...s,
        nickname: u?.nickname || s.username || '考生',
        totalScore,
        maxScore: (s.problemIds || []).length * 100
      };
    });
  }

  adminForceFinishMockSession(sessionId, actor) {
    const sess = this.mockSessions.find((s) => s.id === sessionId);
    if (!sess) throw new Error('模拟场次不存在');
    if (!sess.finishedAt) {
      sess.finishedAt = new Date().toISOString();
      writeJsonAtomic(MOCK_SESSIONS_FILE, this.mockSessions);
      this.addAuditLog(actor, '强制结束模拟赛', `${sess.username} - ${sess.examTitle}`);
    }
    return sess;
  }

  // ---- Admin Submission Update / Delete ----
  updateSubmissionResult(id, judgeResult) {
    const sub = this.submissions.find((s) => s.id === id);
    if (!sub) throw new Error('评测记录不存在');
    Object.assign(sub, judgeResult, { rejudgedAt: new Date().toISOString() });
    writeJsonAtomic(SUBMISSIONS_FILE, this.submissions);
    return sub;
  }

  deleteSubmission(id, actor) {
    const idx = this.submissions.findIndex((s) => s.id === id);
    if (idx < 0) throw new Error('评测记录不存在');
    const [removed] = this.submissions.splice(idx, 1);
    writeJsonAtomic(SUBMISSIONS_FILE, this.submissions);
    this.addAuditLog(actor, '删除提交记录', `${removed.id} (${removed.username} ${removed.problemId})`);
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
