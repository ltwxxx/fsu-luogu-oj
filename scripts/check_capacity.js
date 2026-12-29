#!/usr/bin/env node
// Run on the judge host. Never accept a URL or use the production store.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const History = require('../server/history');
const { setTimeout: pause } = require('node:timers/promises');

const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oj-check-'));
const data = path.join(tmp, 'data/store');
const secret = randomBytes(32).toString('hex');
const accounts = Array.from({ length: 50 }, (_, i) => ({
  username: 'test' + i + '@example.invalid', password: randomBytes(16).toString('hex')
}));
let server, base;
const tokens = [];
const count = n => Array.from({ length: n }, (_, i) => i);
const all = (n, fn) => Promise.all(count(n).map(fn));

function testHistory() {
  const fixture = path.join(tmp, 'migration');
  fs.mkdirSync(fixture);
  const rows = count(3001).map(i => ({
    id: 'R' + (100001 + i), recordNum: 100001 + i, userId: 'fixture', problemId: 'B2001',
    status: 'AC', score: 100, code: 'old', cases: [], createdAt: new Date().toISOString()
  })).reverse();
  const sessions = count(501).map(i => ({ id: 'M' + i, userId: 'fixture', scores: {} }));
  const legacy = path.join(fixture, 'submissions.json');
  fs.writeFileSync(legacy, JSON.stringify(rows));
  fs.writeFileSync(path.join(fixture, 'mock_sessions.json'), JSON.stringify(sessions));
  let h = new History(fixture);
  assert.deepEqual(h.get('R100001'), rows.at(-1));
  assert.equal(h.count(), 3001);
  assert.deepEqual(h.sessions(), sessions);
  assert.equal(h.stats('fixture')[0].ac, 3001);
  assert.equal(h.list()[0].id, 'R103001');
  assert.equal(h.list()[0].code, undefined);
  const id = h.enqueue({ userId: 'fixture', problemId: 'B2001' });
  assert.equal(id, 'R103002');
  h.finish(id, { status: 'WA', score: 0 });
  h.saveSession({ id: 'M501', userId: 'fixture', scores: {} });
  h.db.close();
  h = new History(fixture);
  assert.equal(h.count(), 3002);
  assert.equal(h.sessions().length, 502);
  assert.equal(h.get(id).status, 'WA');
  h.remove(id);
  h.db.close();
  h = new History(fixture);
  assert.equal(h.get(id), null);
  assert.equal(h.enqueue({ userId: 'fixture', problemId: 'B2001' }), 'R103003');
  assert.throws(() => h.reset('fixture'), /还有待完成/);
  h.db.close();
}

async function testQueue() {
  const folder = path.join(tmp, 'queue');
  fs.mkdirSync(folder);
  const history = new History(folder);
  const pool = require('../server/pool')(4, {
    history, getSubmission: id => history.get(id), getProblem: () => ({}), getProblemTestdataDir: () => folder
  }, async () => ({status: 'AC', score: 100}));
  const data = { problemId: 'B2001', userId: 'test' };
  const jobs = [pool.submit(data), pool.submit(data)];
  assert.throws(() => pool.submit(data), {statusCode:429});
  assert.throws(() => history.guardProblem('B2001'), /待完成/);
  for(let i=0;i<102;i++) jobs.push(pool.submit({...data,userId:'u'+i}));
  assert.equal(pool.stats().queued,100);
  assert.throws(() => pool.submit({...data,userId:'overflow'}), {statusCode:429});
  assert.equal(history.count(),104);
  await Promise.all(jobs.map(j=>j.task));
  assert.equal(history.pendingIds().length,0);
  history.db.close();
}

async function start() {
  const socket = net.createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));
  assert.ok(port > 10000);
  base = 'http://127.0.0.1:' + port;
  server = spawn(process.execPath, ['server/index.js'], {
    cwd: tmp, detached: true, stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, TMPDIR: tmp, HOST: '127.0.0.1', PORT: String(port),
      JUDGE_CONCURRENCY: '4', OJ_AUTH_SECRET: secret }
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Startup timeout')), 15000);
    let log = '';
    server.stdout.on('data', chunk => {
      log += chunk;
      if (log.includes('Available languages:')) { clearTimeout(timer); resolve(); }
    });
    server.once('exit', () => { clearTimeout(timer); reject(new Error('Child stopped')); });
  });
  const h = await api('/healthz');
  assert.equal(h.problems, 100);
  assert.equal(h.judge.maxConcurrent, 4);
}

async function stop() {
  if (server?.pid && server.exitCode == null && !server.signalCode) {
    const done = once(server, 'exit');
    process.kill(-server.pid, 'SIGTERM');
    await done;
  }
}

async function api(route, user, body, status = 200, method = body ? 'POST' : 'GET') {
  assert.ok(server?.pid && server.exitCode == null && !server.signalCode);
  const r = await fetch(base + route, {
    method, signal: AbortSignal.timeout(30000),
    headers: { 'Content-Type': 'application/json', ...(tokens[user] ? { Authorization: 'Bearer ' + tokens[user] } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await r.json();
  assert.equal(r.status, status, route + ' returned ' + r.status + ' expected ' + status);
  return json;
}

async function timed(label, fn) {
  const start = performance.now();
  const list = await all(50, async i => {
    const value = await fn(i);
    return { value, ms: Math.round(performance.now() - start) };
  });
  const t = list.map(x => x.ms).sort((a,b) => a-b);
  console.log(label, { users: t.length, p50_ms: t[24], p95_ms: t[47], last_ms: t[49] });
  return list.map(x => x.value);
}

async function waitFor(id, user) {
  const route = '/api/submissions/' + id;
  const start = performance.now();
  while (performance.now() - start < 100000) {
    const info = await api(route + '/status', user);
    assert.ok(!('code' in info) && !('cases' in info));
    if (!['QUEUED','JUDGING'].includes(info.status)) return (await api(route, user)).submission;
    await pause(650);
  }
  throw new Error('Timed out waiting for ' + id);
}

async function main() {
  testHistory();
  await testQueue();
  console.log('Migration, retention, restart and reset guard passed');
  for (const dir of ['server', 'scripts', 'public', 'judge']) fs.mkdirSync(path.join(tmp,dir));
  for (const file of ['judge/runner', 'server/index.js','server/store.js','server/judge.js',
      'server/history.js','server/pool.js','server/admin.js', 'scripts/generate_bank.js',
      ...fs.readdirSync(path.join(root,'scripts')).filter(f=>/^b2.*\.js$/.test(f)).map(f=>'scripts/'+f)]) {
    fs.copyFileSync(path.join(root,file),path.join(tmp,file));
  }
  execFileSync(process.execPath,['scripts/generate_bank.js'],{cwd:tmp});
  assert.ok(!fs.existsSync(path.join(data,'users.json')));
  await start();
  await timed('Register', i => api('/api/auth/register', null, accounts[i], 201));
  await timed('Login', async i => { tokens[i] = (await api('/api/auth/login', null, accounts[i])).token; });
  const info = await api('/api/bootstrap?full=1', 0);
  assert.equal(info.registeredUsersCount,50);
  assert.equal(info.totalSubmissions,0);
  assert.equal(info.languages.filter(l=>l.available).length,7);
  const mocks = await timed('Open mock exam', async i => (await api('/api/mocks/mock-2/start',i,{},201)).session);
  const solution = info.problemDetails.B2085.solution.cpp;
  const post = (i, session) => ({problemId:'B2085',code:solution,language:'cpp17',enableO2:true,mockSessionId:session});
  const submit = '/api/submit?async=1';
  await api(submit, 1, post(1,mocks[0].id),409);

  const ide = all(4,i=>api('/api/run',i,{...post(i),stdin:'10'}));
  await pause(100);
  assert.equal((await api('/healthz')).judge.active,4);
  const t0=performance.now();
  const ids=await timed('Accepted for judging', async i => (await api(submit,i,post(i,mocks[i].id),202)).recordId);
  assert.equal(new Set(ids).size,50);
  const load=(await api('/healthz')).judge;
  console.log('Load after acceptance', load);
  await all(50,i=>api('/api/mock-sessions/'+mocks[i].id+'/finish',i,{}));
  await api(submit,1,post(1,mocks[1].id),409);
  for (const r of await ide) assert.equal(r.result.stdout.trim(),'29');
  const records=await timed('Final verdict after hand-in',i=>waitFor(ids[i],i));
  for(const [i,r] of records.entries()) {
    assert.equal(r.status,'AC',r.id);
    assert.equal(r.score,100);
    assert.equal(r.passedCount,10);
    assert.equal(r.code,solution);
    assert.equal(r.mockSessionId,mocks[i].id);
  }
  console.log('50 C++17/O2 verdicts, elapsed ms including polling:',Math.round(performance.now()-t0));
  const lb=(await api('/api/leaderboard',0)).leaderboard;
  assert.equal(lb.filter(u=>u.solvedCount===1 && u.bestMockScore===100 && u.totalSubmissions===1).length,50);
  assert.equal((await api('/api/submissions/'+ids[2],1)).submission.code,null);
  assert.equal((await api('/api/submissions/'+ids[2],0)).submission.code,solution);
  assert.equal((await api('/api/submissions',2)).submissions.some(s=>'code' in s),false);
  await api('/api/admin/overview',1,null,403);
  assert.equal((await api('/api/admin/overview',0)).stats.totalSubmissions,50);
  console.log('All 50 exam scores, leaderboard, permissions passed');

  const small={problemId:'B2001',language:'python3',code:'a,b=map(int,input().split());print(a+b)'};
  const pending=await all(8,i=>api(submit,i,small,202));
  assert.ok((await api('/healthz')).judge.queued>0);
  await stop();
  await start();
  await all(8,async i=>assert.equal((await waitFor(pending[i].recordId,i)).status,'AC'));
  assert.equal((await api('/api/bootstrap',1)).totalSubmissions,58);
  const wrong=await api('/api/submit',1,{...small,code:'print(3)'});
  assert.equal(wrong.submission.status,'WA');
  const ce=await api('/api/submit',1,{...small,code:'print('});
  assert.equal(ce.submission.status,'CE');
  assert.equal((await api('/api/submissions/'+ce.submission.id,2)).submission.code,null);
  const run=await api('/api/run',1,{...small,stdin:'1 2'});
  assert.equal(run.result.stdout.trim(),'3');
  await api('/api/admin/submissions/'+ids[0]+'/rejudge',0,{},200);
  await api('/api/admin/submissions/'+ids[0],0,null,200,'DELETE');
  assert.equal((await api('/api/bootstrap',0)).mockSessions[0].scores.B2085,undefined);
  assert.equal((await api('/api/admin/backup',0)).submissionsCount,59);
  console.log('Recovery, synchronous clients, WA/CE, IDE, rejudge, deletion and backup passed');
}

main().catch(error=>{console.error(error.message.slice(0,180),error.stack.split('\n').find(s=>s.includes('check_capacity.js')));process.exitCode=1;})
  .finally(async()=>{await stop();fs.rmSync(tmp,{recursive:true,force:true});});
