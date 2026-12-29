const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

// Keep large sources and case output out of all list, ranking and polling queries.
function splitRecord({ id, recordNum, code, cases, compileOutput, ...info }) {
  return [info.userId ?? null, info.problemId, info.status, info.score ?? null,
    JSON.stringify(info), JSON.stringify({ code, cases, compileOutput })];
}

function unpack(row) {
  if (!row) return null;
  return { id: 'R' + row.num, recordNum: row.num, ...JSON.parse(row.info),
    ...(row.detail ? JSON.parse(row.detail) : {}) };
}

function numberOf(id) {
  return /^R[1-9]\d*$/.test(id) ? Number(id.slice(1)) : -1;
}

function readLegacy(dir, name) {
  const file = path.join(dir, name + '.json');
  if (!fs.existsSync(file)) return [];
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(rows)) throw new Error('Expected an array in ' + name);
  return rows;
}

class History {
  constructor(dir) {
    const file = path.join(dir, 'history.sqlite');
    if (!fs.existsSync(file)) fs.closeSync(fs.openSync(file, 'wx', 0o600));
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
    const version = this.db.prepare('PRAGMA user_version').get().user_version;
    if (version === 0) this.transaction(() => this.migrate(dir));
    else if (version !== 1) throw new Error('Unsupported OJ history schema: ' + version);
  }

  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  migrate(dir) {
    const records = readLegacy(dir, 'submissions');
    const sessions = readLegacy(dir, 'mock_sessions');
    this.db.exec(`
      CREATE TABLE submissions (
        num INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, pid TEXT NOT NULL,
        status TEXT NOT NULL, score INTEGER, info TEXT NOT NULL, detail TEXT NOT NULL
      );
      CREATE INDEX by_user ON submissions(uid, num);
      CREATE INDEX by_problem ON submissions(pid, status);
      CREATE INDEX pending ON submissions(num) WHERE status='QUEUED';
      CREATE TABLE sessions (id TEXT UNIQUE NOT NULL, uid TEXT NOT NULL, body TEXT NOT NULL);
      CREATE INDEX by_student ON sessions(uid);
      INSERT INTO sqlite_sequence(name,seq) VALUES ('submissions',100000);
    `);
    const insert = this.db.prepare('INSERT INTO submissions VALUES (?,?,?,?,?,?,?)');
    for (const s of records) {
      const num = numberOf(s.id);
      if (!Number.isSafeInteger(num) || num < 1 || (s.recordNum != null && num !== Number(s.recordNum))) {
        throw new Error('Invalid legacy submission number');
      }
      insert.run(num, ...splitRecord(s));
    }
    const add = this.db.prepare('INSERT INTO sessions VALUES (?,?,?)');
    for (const session of sessions.reverse()) add.run(session.id, session.userId, JSON.stringify(session));
    if (this.count() !== records.length || this.db.prepare('SELECT count(*) n FROM sessions').get().n !== sessions.length) {
      throw new Error('Incomplete OJ data import');
    }
    this.db.exec('PRAGMA user_version=1');
  }

  count() {
    return this.db.prepare('SELECT count(*) n FROM submissions').get().n;
  }

  get(id) {
    return unpack(this.db.prepare('SELECT num,info,detail FROM submissions WHERE num=?').get(numberOf(id)));
  }

  status(id) {
    return this.db.prepare('SELECT status FROM submissions WHERE num=?').get(numberOf(id))?.status;
  }

  pendingIds() {
    return this.db.prepare("SELECT num FROM submissions WHERE status='QUEUED' ORDER BY num").all().map(r => 'R' + r.num);
  }

  pendingForUser(uid) {
    return this.db.prepare("SELECT count(*) n FROM submissions WHERE status='QUEUED' AND uid=?").get(uid).n;
  }

  guardProblem(pid) {
    if (this.db.prepare("SELECT 1 FROM submissions WHERE status='QUEUED' AND pid=?").get(pid)) {
      throw new Error('该题还有待完成的评测，请稍后修改');
    }
  }

  enqueue(data) {
    const record = { ...data, status: 'QUEUED', score: null, createdAt: new Date().toISOString() };
    if (record.mockSessionId) {
      const s = this.session(record.mockSessionId);
      if (!s || s.userId !== record.userId || !s.problemIds.includes(record.problemId) ||
          s.finishedAt || !(Date.parse(s.endsAt) > Date.now())) {
        throw Object.assign(new Error('模拟赛已结束或题目不属于本场，请返回题库重新提交练习'), { statusCode: 409 });
      }
    }
    const { lastInsertRowid } = this.db.prepare(
      'INSERT INTO submissions(uid,pid,status,score,info,detail) VALUES (?,?,?,?,?,?)'
    ).run(...splitRecord(record));
    return 'R' + lastInsertRowid;
  }

  // Admission, not queue latency, decides whether a result counts towards a timed exam.
  finish(id, result, rejudge = false) {
    return this.transaction(() => {
      const s = this.get(id);
      if (!s) throw new Error('评测记录不存在');
      if (rejudge ? s.status === 'QUEUED' : s.status !== 'QUEUED') throw new Error('评测状态已改变');
      const finished = { ...s, ...result, [rejudge ? 'rejudgedAt' : 'judgedAt']: new Date().toISOString() };
      this.db.prepare('UPDATE submissions SET uid=?,pid=?,status=?,score=?,info=?,detail=? WHERE num=?')
        .run(...splitRecord(finished), s.recordNum);
      if (s.mockSessionId) this.refreshScore(s);
      return finished;
    });
  }

  refreshScore(s) {
    const session = this.session(s.mockSessionId);
    if (!session || session.userId !== s.userId || !session.problemIds.includes(s.problemId)) return;
    const best = unpack(this.db.prepare(`SELECT num,info FROM submissions
      WHERE uid=? AND pid=? AND status NOT IN ('QUEUED','SE') AND json_extract(info,'$.mockSessionId')=?
      ORDER BY score DESC, num DESC LIMIT 1`).get(s.userId, s.problemId, s.mockSessionId));
    if (best) {
      session.scores[s.problemId] = { score: best.score, status: best.status, recordId: best.id, timeMs: best.totalTimeMs };
    } else delete session.scores[s.problemId];
    this.saveSession(session);
  }

  remove(id) {
    return this.transaction(() => {
      const s = this.get(id);
      if (!s) throw new Error('评测记录不存在');
      if (s.status === 'QUEUED') throw new Error('请等本次评测结束后再删除');
      this.db.prepare('DELETE FROM submissions WHERE num=?').run(s.recordNum);
      if (s.mockSessionId) this.refreshScore(s);
      return s;
    });
  }

  reset(uid) {
    this.transaction(() => {
      if (this.pendingForUser(uid)) throw Object.assign(new Error('还有待完成的评测，请稍后重试'), { statusCode: 409 });
      this.db.prepare('DELETE FROM submissions WHERE uid=?').run(uid);
      this.db.prepare('DELETE FROM sessions WHERE uid=?').run(uid);
    });
  }

  list({ userId, username, problemId, status, language } = {}) {
    const conditions = [], args = [];
    function where(sql, ...values) { conditions.push(sql); args.push(...values); }
    if (userId) where('uid=?', userId);
    if (problemId) where('instr(pid,?)>0', problemId.trim().toUpperCase());
    if (status && status !== 'all') where('status=?', status);
    if (language && language !== 'all') where("json_extract(info,'$.language')=?", language);
    if (username) {
      const q = username.trim().toLowerCase();
      where("(instr(lower(json_extract(info,'$.username')),?) OR instr(lower(json_extract(info,'$.nickname')),?))", q, q);
    }
    const filter = conditions.length ? ' WHERE ' + conditions.join(' AND ') : '';
    return this.db.prepare('SELECT num,info FROM submissions' + filter + ' ORDER BY num DESC LIMIT 120').all(...args).map(unpack);
  }

  stats(uid) {
    const filter = uid ? ' AND uid=?' : '';
    return this.db.prepare(`SELECT pid,COUNT(*) total,SUM(status='AC') ac,MAX(score) best
      FROM submissions WHERE status NOT IN ('QUEUED','SE')` + filter + ' GROUP BY pid').all(...(uid ? [uid] : []));
  }

  leaderboard() {
    return this.db.prepare(`SELECT uid,pid,COUNT(*) total,SUM(status='AC') ac,MAX(score) best,
      MAX(json_extract(info,'$.createdAt')) lastActive,
      MAX(CASE WHEN status='AC' THEN json_extract(info,'$.createdAt') END) lastAc
      FROM submissions WHERE status NOT IN ('QUEUED','SE') GROUP BY uid,pid`).iterate();
  }

  overview() {
    return this.db.prepare(`SELECT status,json_extract(info,'$.languageName') languageName,COUNT(*) n
      FROM submissions GROUP BY status,languageName`).all();
  }

  session(id) {
    const row = this.db.prepare('SELECT body FROM sessions WHERE id=?').get(id);
    return row ? JSON.parse(row.body) : null;
  }

  sessions(limit = -1, uid = null) {
    const sql = 'SELECT body FROM sessions' + (uid ? ' WHERE uid=?' : '') + ' ORDER BY rowid DESC LIMIT ?';
    return this.db.prepare(sql).all(...(uid ? [uid, limit] : [limit])).map(row => JSON.parse(row.body));
  }

  saveSession(session) {
    this.db.prepare(`INSERT INTO sessions VALUES (?,?,?)
      ON CONFLICT(id) DO UPDATE SET body=excluded.body`).run(session.id, session.userId, JSON.stringify(session));
  }
}

module.exports = History;
