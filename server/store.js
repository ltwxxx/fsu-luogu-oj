const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PROBLEMS_DIR = path.join(ROOT, 'data', 'problems');
const STORE_DIR = path.join(ROOT, 'data', 'store');
const SUBMISSIONS_FILE = path.join(STORE_DIR, 'submissions.json');
const MOCK_SESSIONS_FILE = path.join(STORE_DIR, 'mock_sessions.json');
const TRAINING_LISTS_FILE = path.join(STORE_DIR, 'training_lists.json');
const MOCK_EXAMS_FILE = path.join(STORE_DIR, 'mock_exams.json');

fs.mkdirSync(PROBLEMS_DIR, { recursive: true });
fs.mkdirSync(STORE_DIR, { recursive: true });

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  const tmp = `${filePath}.tmp`;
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

class Store {
  constructor() {
    this.problems = new Map();
    this.trainingLists = [];
    this.mockExams = [];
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
          this.problems.set(meta.id, meta);
        } catch {}
      }
    }
    this.trainingLists = readJsonSafe(TRAINING_LISTS_FILE, []);
    this.mockExams = readJsonSafe(MOCK_EXAMS_FILE, []);
    this.submissions = readJsonSafe(SUBMISSIONS_FILE, []);
    this.mockSessions = readJsonSafe(MOCK_SESSIONS_FILE, []);
    const maxId = this.submissions.reduce((m, s) => Math.max(m, Number(s.recordNum || 0)), 100000);
    this.nextRecordId = maxId + 1;
  }

  getProblem(id) {
    return this.problems.get(id) || null;
  }

  getProblemTestdataDir(id) {
    return path.join(PROBLEMS_DIR, id, 'testdata');
  }

  getStatsMap() {
    const map = new Map();
    for (const id of this.problems.keys()) {
      map.set(id, { total: 0, ac: 0, bestScore: -1, status: 'NONE' });
    }
    for (const sub of this.submissions) {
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

  listProblems(filters = {}) {
    const statsMap = this.getStatsMap();
    const listLookup = new Map(this.trainingLists.map((l) => [l.id, new Set(l.problemIds)]));
    let items = Array.from(this.problems.values()).map((p) => {
      const st = statsMap.get(p.id) || { total: 0, ac: 0, bestScore: -1, status: 'NONE' };
      return {
        id: p.id,
        title: p.title,
        listId: p.listId,
        difficulty: p.difficulty,
        tags: p.tags || [],
        timeLimitMs: p.timeLimitMs,
        memoryLimitMb: p.memoryLimitMb,
        testCaseCount: p.testCaseCount,
        luoguUrl: p.luoguUrl || '',
        userStatus: st.status,
        bestScore: st.bestScore,
        submissionsCount: st.total,
        acceptedCount: st.ac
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

  addSubmission(sub) {
    const recordNum = this.nextRecordId++;
    const full = {
      id: `R${recordNum}`,
      recordNum,
      createdAt: new Date().toISOString(),
      ...sub
    };
    this.submissions.unshift(full);
    if (this.submissions.length > 500) {
      this.submissions = this.submissions.slice(0, 500);
    }
    writeJsonAtomic(SUBMISSIONS_FILE, this.submissions);

    // If submitted inside an active mock session, record best score
    if (full.mockSessionId) {
      const sess = this.mockSessions.find((s) => s.id === full.mockSessionId);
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
    return list.slice(0, 100).map((s) => ({
      id: s.id,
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

  startMockSession(examId) {
    const exam = this.mockExams.find((m) => m.id === examId);
    if (!exam) throw new Error('模拟卷不存在');
    const session = {
      id: `M${Date.now()}`,
      examId: exam.id,
      examTitle: exam.title,
      startedAt: new Date().toISOString(),
      endsAt: new Date(Date.now() + exam.durationMinutes * 60 * 1000).toISOString(),
      finishedAt: null,
      problemIds: exam.problemIds,
      scores: {}
    };
    this.mockSessions.unshift(session);
    if (this.mockSessions.length > 50) this.mockSessions = this.mockSessions.slice(0, 50);
    writeJsonAtomic(MOCK_SESSIONS_FILE, this.mockSessions);
    return session;
  }

  finishMockSession(sessionId) {
    const sess = this.mockSessions.find((s) => s.id === sessionId);
    if (!sess) throw new Error('模拟场次不存在');
    if (!sess.finishedAt) {
      sess.finishedAt = new Date().toISOString();
      writeJsonAtomic(MOCK_SESSIONS_FILE, this.mockSessions);
    }
    return sess;
  }

  resetProgress() {
    this.submissions = [];
    this.mockSessions = [];
    this.nextRecordId = 100001;
    writeJsonAtomic(SUBMISSIONS_FILE, []);
    writeJsonAtomic(MOCK_SESSIONS_FILE, []);
  }
}

module.exports = new Store();
