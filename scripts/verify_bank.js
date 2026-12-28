#!/usr/bin/env node
/**
 * Compiles and judges ALL 100 problems (B2001-B2100) using both their reference C++17
 * and Python 3 solutions against all 1000 real test cases via server/judge.js.
 */
const store = require('../server/store');
const { judgeSubmission } = require('../server/judge');

async function main() {
  const problems = store.listProblems();
  console.log(`Verifying ${problems.length} problems across C++17 and Python 3...`);
  const failures = [];

  for (const item of problems) {
    const p = store.getProblem(item.id);
    const tdDir = store.getProblemTestdataDir(p.id);

    for (const [lang, code] of [['cpp17', p.solution.cpp], ['python3', p.solution.python]]) {
      const res = await judgeSubmission({
        problem: p,
        testdataDir: tdDir,
        language: lang,
        code,
        enableO2: lang === 'cpp17'
      });
      if (res.status !== 'AC' || res.score !== 100) {
        const failedCase = res.cases.find((c) => c.status !== 'AC');
        failures.push({
          id: p.id,
          lang,
          status: res.status,
          score: res.score,
          detail: res.compileOutput || (failedCase ? `#${failedCase.id} ${failedCase.message} | in=${failedCase.inputPreview} | exp=${failedCase.expectedPreview} | act=${failedCase.actualPreview}` : '')
        });
      }
    }
    process.stdout.write('.');
  }
  console.log('\n');

  if (failures.length > 0) {
    console.error(`FAILED (${failures.length}):`);
    for (const f of failures) {
      console.error(`  ${f.id} [${f.lang}] => ${f.status} (${f.score}): ${f.detail}`);
    }
    process.exit(1);
  }
  console.log(`ALL ${problems.length * 2} reference submissions (C++17 + Python 3) scored 100 AC across ${problems.length * 10} test cases!`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
