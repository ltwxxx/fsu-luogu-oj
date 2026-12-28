#!/usr/bin/env node
/**
 * Generates the complete 100-problem Luogu Beginner Bank (B2001 - B2100)
 * under data/problems/<id>/ (meta.json + testdata/1.in .. 10.out),
 * plus Luogu-style training lists (题单) and FSU Re-Exam timed mock exams (模拟赛).
 */
const fs = require('fs');
const path = require('path');

const allProblems = [
  ...require('./b2001_b2025'),
  ...require('./b2026_b2050'),
  ...require('./b2051_b2075'),
  ...require('./b2076_b2100')
];

const ROOT = path.resolve(__dirname, '..');
const PROBLEMS_DIR = path.join(ROOT, 'data', 'problems');
const STORE_DIR = path.join(ROOT, 'data', 'store');

// Clean previous generated B1xxx / B2xxx folders if re-generating cleanly
fs.mkdirSync(PROBLEMS_DIR, { recursive: true });
fs.mkdirSync(STORE_DIR, { recursive: true });

for (const entry of fs.readdirSync(PROBLEMS_DIR)) {
  if (/^B10\d\d$/.test(entry)) {
    fs.rmSync(path.join(PROBLEMS_DIR, entry), { recursive: true, force: true });
  }
}

const TRAINING_LISTS = [
  {
    id: 'list-1',
    code: 'B2001-B2020',
    title: '【入门1】顺序结构与基本输入输出',
    subtitle: '掌握标准输入输出、对齐格式化、基础四则运算、浮点精度控制与字符 ASCII 码',
    difficulty: '入门',
    badgeColor: '#fe4c61',
    problemIds: allProblems.filter((p) => p.listId === 'list-1').map((p) => p.id)
  },
  {
    id: 'list-2',
    code: 'B2021-B2034',
    title: '【入门2】数据类型、格式化与几何算术',
    subtitle: '深入练习单/双精度浮点格式、字符图形、几何公式、等差数列与位运算幂',
    difficulty: '入门',
    badgeColor: '#fe4c61',
    problemIds: allProblems.filter((p) => p.listId === 'list-2').map((p) => p.id)
  },
  {
    id: 'list-3',
    code: 'B2035-B2053',
    title: '【入门3】分支结构与条件判定',
    subtitle: '熟练运用 if-else、switch、逻辑组合、分段函数、简单计算器与一元二次方程求解',
    difficulty: '入门',
    badgeColor: '#fe4c61',
    problemIds: allProblems.filter((p) => p.listId === 'list-3').map((p) => p.id)
  },
  {
    id: 'list-4',
    code: 'B2054-B2070',
    title: '【入门4】循环基础与数值统计',
    subtitle: '掌握均值/极值统计、斐波那契数列、鸡尾酒疗法、救援模拟与分数级数求和',
    difficulty: '入门',
    badgeColor: '#fe4c61',
    problemIds: allProblems.filter((p) => p.listId === 'list-4').map((p) => p.id)
  },
  {
    id: 'list-5',
    code: 'B2071-B2086',
    title: '【入门5】循环进阶、数位拆解与素数',
    subtitle: '掌握同余取模、长除法、角谷猜想、泰勒级数、数字统计、质因数分解与第 n 小质数',
    difficulty: '入门',
    badgeColor: '#f39c11',
    problemIds: allProblems.filter((p) => p.listId === 'list-5').map((p) => p.id)
  },
  {
    id: 'list-6',
    code: 'B2087-B2100',
    title: '【入门6】一维数组、桶计数与二维矩阵',
    subtitle: '涵盖数组逆序、向量点积、开关灯、白细胞计数、直方图、去重与矩阵行列对角线操作',
    difficulty: '入门',
    badgeColor: '#f39c11',
    problemIds: allProblems.filter((p) => p.listId === 'list-6').map((p) => p.id)
  },
  {
    id: 'list-fsu',
    code: 'FSU高频',
    title: '【佛山大学复试】机试基础高频精选',
    subtitle: '从 B2001–B2100 中挑出的最贴近佛山大学考研复试机试考点的核心必刷题',
    difficulty: '入门',
    badgeColor: '#3498db',
    problemIds: ['B2001', 'B2014', 'B2031', 'B2037', 'B2049', 'B2052', 'B2053', 'B2056', 'B2064', 'B2077', 'B2082', 'B2084', 'B2085', 'B2089', 'B2095', 'B2098', 'B2099', 'B2100']
  }
];

const MOCK_EXAMS = [
  {
    id: 'mock-1',
    title: '佛山大学复试机试模拟卷一（顺序与分支基础）',
    durationMinutes: 90,
    mode: 'IOI',
    difficulty: '入门',
    description: '重点考查浮点精度输出、几何面积计算、分支条件判定与简单计算器实现。',
    problemIds: ['B2014', 'B2031', 'B2048', 'B2052']
  },
  {
    id: 'mock-2',
    title: '佛山大学复试机试模拟卷二（循环、数论与素数）',
    durationMinutes: 120,
    mode: 'IOI',
    difficulty: '入门',
    description: '模拟复试常见循环与数论题型，涵盖斐波那契、角谷猜想、质因数分解与第 n 小质数。',
    problemIds: ['B2056', 'B2064', 'B2077', 'B2084', 'B2085']
  },
  {
    id: 'mock-3',
    title: '佛山大学复试机试模拟卷三（数组、去重与矩阵）',
    durationMinutes: 120,
    mode: 'IOI',
    difficulty: '普及−',
    description: '重点检验数组逆序、统计误差、去重以及二维矩阵交换行与对角线定位等综合编码能力。',
    problemIds: ['B2089', 'B2095', 'B2098', 'B2099', 'B2100']
  }
];

let totalTests = 0;

if (allProblems.length !== 100) {
  throw new Error(`Expected 100 problems (B2001-B2100), got ${allProblems.length}`);
}

for (const p of allProblems) {
  const pDir = path.join(PROBLEMS_DIR, p.id);
  const tdDir = path.join(pDir, 'testdata');
  fs.mkdirSync(tdDir, { recursive: true });

  const inputs = p.genInputs();
  if (inputs.length !== 10) {
    throw new Error(`Problem ${p.id} expected 10 testcases, got ${inputs.length}`);
  }

  for (let i = 0; i < inputs.length; i++) {
    const rawIn = inputs[i];
    const out = p.solve(rawIn);
    fs.writeFileSync(path.join(tdDir, `${i + 1}.in`), rawIn.endsWith('\n') || rawIn === '' ? rawIn : `${rawIn}\n`, 'utf8');
    fs.writeFileSync(path.join(tdDir, `${i + 1}.out`), `${out}\n`, 'utf8');
    totalTests++;
  }

  // Verify samples match solver!
  for (let sIdx = 0; sIdx < p.samples.length; sIdx++) {
    const sample = p.samples[sIdx];
    const got = p.solve(sample.input).trim();
    const exp = sample.output.trim();
    if (p.checker === 'float_tokens') {
      const gTok = got.split(/\s+/).map(Number);
      const eTok = exp.split(/\s+/).map(Number);
      const ok = gTok.length === eTok.length && gTok.every((v, k) => Math.abs(v - eTok[k]) <= Math.max(1e-3, 1e-3 * Math.abs(eTok[k])));
      if (!ok) {
        throw new Error(`Float sample mismatch on ${p.id} sample #${sIdx + 1}:\nExpected: ${exp}\nGot: ${got}`);
      }
    } else if (got !== exp) {
      throw new Error(`Sample mismatch on ${p.id} sample #${sIdx + 1}:\nExpected:\n${exp}\nGot:\n${got}`);
    }
  }

  const meta = {
    id: p.id,
    title: p.title,
    listId: p.listId,
    difficulty: p.difficulty,
    tags: p.tags,
    timeLimitMs: p.timeLimitMs || 1000,
    memoryLimitMb: p.memoryLimitMb || 128,
    checker: p.checker || 'standard',
    eps: p.eps || null,
    background: p.background || '',
    description: p.description,
    inputFormat: p.inputFormat,
    outputFormat: p.outputFormat,
    samples: p.samples,
    hint: p.hint || '',
    solution: p.solution,
    testCaseCount: inputs.length,
    source: '洛谷入门与面试题库（B2001–B2100）· 佛山大学复试机试模拟',
    luoguUrl: `https://www.luogu.com.cn/problem/${p.id}`,
    createdAt: '2026-12-28T00:00:00.000Z'
  };

  fs.writeFileSync(path.join(pDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
}

fs.writeFileSync(path.join(STORE_DIR, 'training_lists.json'), JSON.stringify(TRAINING_LISTS, null, 2), 'utf8');
fs.writeFileSync(path.join(STORE_DIR, 'mock_exams.json'), JSON.stringify(MOCK_EXAMS, null, 2), 'utf8');

console.log(`Generated ${allProblems.length} problems (B2001-B2100) and ${totalTests} test cases successfully.`);
