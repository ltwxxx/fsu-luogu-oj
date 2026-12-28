#!/usr/bin/env node
/**
 * 20-Concurrent-User Stress, Isolation, Privacy & Leaderboard Verification Test
 */
const BASE = process.env.OJ_URL || 'http://127.0.0.1:7860';

async function req(url, opts = {}) {
  const r = await fetch(BASE + url, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts
  });
  const data = await r.json();
  return { status: r.status, data };
}

(async () => {
  const t0 = Date.now();
  // 1. Register 20 concurrent users simultaneously
  const users = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      req('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username: `stu_${i + 1}`, nickname: `考生${i + 1}`, password: 'pass1234' })
      })
    )
  );
  if (users.some((u) => u.status !== 201)) {
    throw new Error('Register failed: ' + JSON.stringify(users.find((u) => u.status !== 201)));
  }
  console.log(
    `1) 20 users registered concurrently in ${Date.now() - t0}ms (firstRole=${users[0].data.user.role}, others=${users[1].data.user.role})`
  );

  // 2. All 20 users submit code SIMULTANEOUSLY (mix of C++17 AC, Python AC, Java AC, C++ WA)
  const t1 = Date.now();
  const cppAC = '#include <bits/stdc++.h>\nusing namespace std;\nint main(){ long long a,b; cin>>a>>b; cout<<a+b<<endl; }';
  const pyAC = 'a,b=map(int,input().split()); print(a+b)';
  const javaAC = 'import java.util.*; public class Main { public static void main(String[] a){ Scanner s=new Scanner(System.in); System.out.println(s.nextLong()+s.nextLong()); } }';
  const cppWA = '#include <iostream>\nint main(){ std::cout << 3 << std::endl; }';

  const subs = await Promise.all(
    users.map((u, i) => {
      const tok = u.data.token;
      const mode = i % 4;
      const payload =
        mode === 0
          ? { problemId: 'B2001', language: 'cpp17', code: cppAC, enableO2: true }
          : mode === 1
          ? { problemId: 'B2001', language: 'python3', code: pyAC }
          : mode === 2
          ? { problemId: 'B2001', language: 'java', code: javaAC }
          : { problemId: 'B2001', language: 'cpp17', code: cppWA };
      return req('/api/submit', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + tok },
        body: JSON.stringify(payload)
      });
    })
  );
  const judgeMs = Date.now() - t1;
  const acCnt = subs.filter((s) => s.data.submission?.status === 'AC').length;
  const waCnt = subs.filter((s) => s.data.submission?.status === 'WA').length;
  console.log(
    `2) 20 SIMULTANEOUS submissions (5 C++17 + 5 Python + 5 Java + 5 WA) judged in ${judgeMs}ms (avg ${(judgeMs / 20).toFixed(0)}ms/user): AC=${acCnt}, WA=${waCnt}`
  );
  if (acCnt !== 15 || waCnt !== 5) {
    throw new Error(`Unexpected counts AC=${acCnt}, WA=${waCnt}`);
  }

  // 3. Verify cross-user code privacy & per-user AC progress isolation
  const adminTok = users[0].data.token;
  const stu2Tok = users[1].data.token;
  const stu4Tok = users[3].data.token;
  const stu1SubId = subs[0].data.submission.id;

  const viewOther = await req(`/api/submissions/${stu1SubId}`, { headers: { Authorization: 'Bearer ' + stu2Tok } });
  if (viewOther.data.submission.canViewCode !== false || viewOther.data.submission.code !== null) {
    throw new Error('PRIVACY LEAK: student 2 saw student 1 code!');
  }
  const viewOwn = await req(`/api/submissions/${stu1SubId}`, { headers: { Authorization: 'Bearer ' + adminTok } });
  if (viewOwn.data.submission.canViewCode !== true || !viewOwn.data.submission.code) {
    throw new Error('Owner cannot view own code!');
  }
  const b2 = await req('/api/bootstrap', { headers: { Authorization: 'Bearer ' + stu2Tok } });
  const b4 = await req('/api/bootstrap', { headers: { Authorization: 'Bearer ' + stu4Tok } });
  if (b2.data.solvedCount !== 1 || b4.data.solvedCount !== 0) {
    throw new Error(`Isolation mismatch: stu2=${b2.data.solvedCount}, stu4=${b4.data.solvedCount}`);
  }
  console.log('3) Privacy & per-user isolation verified: stu2 solved=1, stu4 solved=0, cross-user code hidden!');

  // 4. Verify Leaderboard
  const lb = await req('/api/leaderboard');
  if (lb.data.leaderboard.length !== 20 || lb.data.leaderboard[0].solvedCount !== 1 || lb.data.leaderboard[19].solvedCount !== 0) {
    throw new Error('Leaderboard mismatch');
  }
  console.log(`4) Leaderboard verified: ${lb.data.leaderboard.length} users ranked accurately (#1=${lb.data.leaderboard[0].nickname}, AC=${lb.data.leaderboard[0].solvedCount}).`);

  console.log('=== ALL 20-USER CONCURRENCY, PRIVACY & RANKING CHECKS PASSED! ===');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
