const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const RUNNER_BIN = path.join(ROOT, 'judge', 'runner');
const INCLUDE_DIR = path.join(ROOT, 'judge', 'include');

function commandWorks(cmd, args) {
  try {
    execFileSync(cmd, args, { stdio: 'pipe', timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

function getVersionLine(cmd, args) {
  try {
    const out = execFileSync(cmd, args, { stdio: 'pipe', timeout: 3000, encoding: 'utf8' });
    return out.trim().split(/\r?\n/)[0] || '';
  } catch (err) {
    const msg = (err.stdout || err.stderr || '').toString().trim();
    return msg.split(/\r?\n/)[0] || '';
  }
}

function detectLanguages() {
  const hasGpp = commandWorks('g++', ['--version']);
  const hasGcc = commandWorks('gcc', ['--version']);
  const hasPy3 = commandWorks('python3', ['--version']);
  const hasNode = commandWorks('node', ['-v']);
  const hasJavac = commandWorks('javac', ['-version']) && commandWorks('java', ['-version']);

  const gppVer = hasGpp ? getVersionLine('g++', ['--version']) : '未检测到 g++';
  const gccVer = hasGcc ? getVersionLine('gcc', ['--version']) : '未检测到 gcc';
  const pyVer = hasPy3 ? getVersionLine('python3', ['--version']) : '未检测到 python3';
  const nodeVer = hasNode ? `Node.js ${getVersionLine('node', ['-v'])}` : '未检测到 node';
  const javaVer = hasJavac ? getVersionLine('javac', ['-version']) : '未检测到 JDK（安装 OpenJDK 后自动启用）';

  return [
    {
      id: 'cpp17',
      name: 'C++17 (GCC)',
      shortName: 'C++17',
      ext: '.cpp',
      supportsO2: true,
      available: hasGpp,
      version: gppVer,
      timeMultiplier: 1,
      template: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    
    return 0;
}
`
    },
    {
      id: 'cpp20',
      name: 'C++20 (GCC)',
      shortName: 'C++20',
      ext: '.cpp',
      supportsO2: true,
      available: hasGpp,
      version: gppVer,
      timeMultiplier: 1,
      template: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    
    return 0;
}
`
    },
    {
      id: 'cpp14',
      name: 'C++14 (GCC)',
      shortName: 'C++14',
      ext: '.cpp',
      supportsO2: true,
      available: hasGpp,
      version: gppVer,
      timeMultiplier: 1,
      template: `#include <bits/stdc++.h>
using namespace std;

int main() {
    
    return 0;
}
`
    },
    {
      id: 'c11',
      name: 'C (GCC 11)',
      shortName: 'C',
      ext: '.c',
      supportsO2: true,
      available: hasGcc,
      version: gccVer,
      timeMultiplier: 1,
      template: `#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>

int main(void) {
    
    return 0;
}
`
    },
    {
      id: 'python3',
      name: 'Python 3',
      shortName: 'Python 3',
      ext: '.py',
      supportsO2: false,
      available: hasPy3,
      version: pyVer,
      timeMultiplier: 2,
      template: `import sys

def main():
    data = sys.stdin.read().split()
    pass

if __name__ == "__main__":
    main()
`
    },
    {
      id: 'javascript',
      name: 'JavaScript (Node.js)',
      shortName: 'Node.js',
      ext: '.js',
      supportsO2: false,
      available: hasNode,
      version: nodeVer,
      timeMultiplier: 2,
      template: `const fs = require('fs');
const input = fs.readFileSync(0, 'utf8').trim();
// Write your solution here
console.log(input);
`
    },
    {
      id: 'java',
      name: 'Java (OpenJDK)',
      shortName: 'Java',
      ext: '.java',
      supportsO2: false,
      available: hasJavac,
      version: javaVer,
      timeMultiplier: 2,
      template: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        
    }
}
`
    }
  ];
}

const LANGUAGES = detectLanguages();
const LANG_MAP = new Map(LANGUAGES.map((l) => [l.id, l]));

function runProcess(cmd, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd: options.cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: options.env || process.env
    });

    let stdout = '';
    let stderr = '';
    let killed = false;
    const maxBytes = options.maxOutputBytes || 256 * 1024;

    child.stdout.on('data', (chunk) => {
      if (stdout.length < maxBytes) stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      if (stderr.length < maxBytes) stderr += chunk.toString('utf8');
    });

    const timer = setTimeout(() => {
      killed = true;
      try {
        child.kill('SIGKILL');
      } catch {}
    }, options.timeoutMs || 12000);

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: `${stderr}\n${err.message}`.trim(), killed });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr, killed });
    });
  });
}

async function compileCode(langId, code, workDir, enableO2) {
  const lang = LANG_MAP.get(langId);
  if (!lang) return { ok: false, error: `不支持的语言: ${langId}` };
  if (!lang.available) return { ok: false, error: `${lang.name} 当前环境未安装：${lang.version}` };

  if (langId === 'cpp14' || langId === 'cpp17' || langId === 'cpp20') {
    const srcPath = path.join(workDir, 'main.cpp');
    const binPath = path.join(workDir, 'main');
    fs.writeFileSync(srcPath, code, 'utf8');
    const stdFlag = langId === 'cpp14' ? '-std=c++14' : langId === 'cpp20' ? '-std=c++20' : '-std=c++17';
    const includeArgs = process.platform === 'darwin' ? ['-I', INCLUDE_DIR] : [];
    const args = [stdFlag, ...(enableO2 ? ['-O2'] : []), '-DONLINE_JUDGE', ...includeArgs, srcPath, '-o', binPath];
    const res = await runProcess('g++', args, { cwd: workDir, timeoutMs: 12000 });
    if (res.code !== 0) {
      return { ok: false, error: (res.stderr || res.stdout || '编译失败').trim() };
    }
    return { ok: true, runCmd: [binPath], isCompiled: true };
  }

  if (langId === 'c11') {
    const srcPath = path.join(workDir, 'main.c');
    const binPath = path.join(workDir, 'main');
    fs.writeFileSync(srcPath, code, 'utf8');
    const args = ['-std=c11', ...(enableO2 ? ['-O2'] : []), '-DONLINE_JUDGE', srcPath, '-o', binPath, '-lm'];
    const res = await runProcess('gcc', args, { cwd: workDir, timeoutMs: 12000 });
    if (res.code !== 0) {
      return { ok: false, error: (res.stderr || res.stdout || '编译失败').trim() };
    }
    return { ok: true, runCmd: [binPath], isCompiled: true };
  }

  if (langId === 'python3') {
    const srcPath = path.join(workDir, 'main.py');
    fs.writeFileSync(srcPath, code, 'utf8');
    // Syntax check first so syntax errors show as CE like compiled languages or clear RE
    const check = await runProcess('python3', ['-m', 'py_compile', srcPath], { cwd: workDir, timeoutMs: 5000 });
    if (check.code !== 0) {
      return { ok: false, error: (check.stderr || check.stdout || 'Python 语法错误').trim() };
    }
    return { ok: true, runCmd: ['python3', '-I', srcPath], isCompiled: false };
  }

  if (langId === 'javascript') {
    const srcPath = path.join(workDir, 'main.js');
    fs.writeFileSync(srcPath, code, 'utf8');
    const check = await runProcess('node', ['--check', srcPath], { cwd: workDir, timeoutMs: 5000 });
    if (check.code !== 0) {
      return { ok: false, error: (check.stderr || check.stdout || 'JavaScript 语法错误').trim() };
    }
    return { ok: true, runCmd: ['node', srcPath], isCompiled: false };
  }

  if (langId === 'java') {
    const srcPath = path.join(workDir, 'Main.java');
    fs.writeFileSync(srcPath, code, 'utf8');
    const res = await runProcess('javac', ['-encoding', 'UTF-8', srcPath], { cwd: workDir, timeoutMs: 15000 });
    if (res.code !== 0) {
      return { ok: false, error: (res.stderr || res.stdout || 'Java 编译失败').trim() };
    }
    return { ok: true, runCmd: ['java', '-Xmx192m', '-cp', workDir, 'Main'], isCompiled: false };
  }

  return { ok: false, error: `未知语言: ${langId}` };
}

async function execWithRunner(runCmd, stdinPath, workDir, timeLimitMs, memoryLimitMb, isCompiled) {
  const outPath = path.join(workDir, 'run.out');
  const errPath = path.join(workDir, 'run.err');
  const metaPath = path.join(workDir, 'run.meta');
  // Add macOS dyld/AMFI startup grace for wall-clock kill while checking exact CPU time against timeLimitMs.
  const wallGrace = isCompiled ? 800 : 1200;
  const runnerWallMs = timeLimitMs + wallGrace;
  const memLimitKb = Math.max(memoryLimitMb * 1024, isCompiled ? 65536 : 262144);

  const runnerArgs = [
    String(runnerWallMs),
    String(memLimitKb),
    stdinPath,
    outPath,
    errPath,
    metaPath,
    '--',
    ...runCmd
  ];

  await runProcess(RUNNER_BIN, runnerArgs, {
    cwd: workDir,
    timeoutMs: runnerWallMs + 3000
  });

  let meta = { exitCode: -1, signal: 0, timedOut: false, mle: false, wallMs: 0, cpuMs: 0, maxRssKb: 0 };
  try {
    meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch {}

  const readCapped = (filePath, cap = 256 * 1024) => {
    try {
      const stat = fs.statSync(filePath);
      const fd = fs.openSync(filePath, 'r');
      const len = Math.min(stat.size, cap);
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, 0);
      fs.closeSync(fd);
      return buf.toString('utf8');
    } catch {
      return '';
    }
  };

  return {
    meta,
    stdout: readCapped(outPath),
    stderr: readCapped(errPath, 32 * 1024)
  };
}

function normalizeLines(text) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const cleaned = lines.map((line) => line.replace(/[ \t]+$/, ''));
  while (cleaned.length > 0 && cleaned[cleaned.length - 1] === '') {
    cleaned.pop();
  }
  return cleaned;
}

function compareStandard(expectedRaw, actualRaw) {
  const exp = normalizeLines(expectedRaw);
  const act = normalizeLines(actualRaw);
  const maxLen = Math.max(exp.length, act.length);

  for (let i = 0; i < maxLen; i++) {
    const eLine = exp[i];
    const aLine = act[i];
    if (eLine === undefined) {
      return {
        ok: false,
        message: `Wrong Answer. Too many lines: expected ${exp.length} line(s), read ${act.length} line(s).`
      };
    }
    if (aLine === undefined) {
      return {
        ok: false,
        message: `Wrong Answer. Unexpected EOF on line ${i + 1}: expected '${eLine.slice(0, 40)}'.`
      };
    }
    if (eLine !== aLine) {
      let col = 0;
      while (col < eLine.length && col < aLine.length && eLine[col] === aLine[col]) col++;
      const readSnippet = (aLine.slice(col, col + 20) || 'EOL');
      const expSnippet = (eLine.slice(col, col + 20) || 'EOL');
      return {
        ok: false,
        message: `Wrong Answer. On line ${i + 1} column ${col + 1}, read '${readSnippet}', expected '${expSnippet}'.`
      };
    }
  }
  return { ok: true, message: `Accepted. Matched all ${exp.length} line(s).` };
}

function compareFloatTokens(expectedRaw, actualRaw, eps = 1e-4) {
  const expToks = expectedRaw.trim() ? expectedRaw.trim().split(/\s+/) : [];
  const actToks = actualRaw.trim() ? actualRaw.trim().split(/\s+/) : [];
  if (expToks.length !== actToks.length) {
    return {
      ok: false,
      message: `Wrong Answer. Expected ${expToks.length} token(s), read ${actToks.length} token(s).`
    };
  }
  for (let i = 0; i < expToks.length; i++) {
    const eNum = Number(expToks[i]);
    const aNum = Number(actToks[i]);
    if (Number.isNaN(eNum) || Number.isNaN(aNum)) {
      if (expToks[i] !== actToks[i]) {
        return {
          ok: false,
          message: `Wrong Answer. Token #${i + 1}: read '${actToks[i]}', expected '${expToks[i]}'.`
        };
      }
      continue;
    }
    const diff = Math.abs(aNum - eNum);
    const tol = eps * Math.max(1, Math.abs(eNum));
    if (diff > tol) {
      return {
        ok: false,
        message: `Wrong Answer. Token #${i + 1}: read ${aNum}, expected ${eNum} (diff ${diff.toExponential(2)} > ${tol.toExponential(2)}).`
      };
    }
  }
  return { ok: true, message: `Accepted (Special Judge, eps=${eps}).` };
}

function truncatePreview(str, max = 300) {
  if (!str) return '';
  return str.length > max ? `${str.slice(0, max)}...` : str;
}

async function runCustomCode({ language, code, stdin = '', enableO2 = false, timeLimitMs = 2000, memoryLimitMb = 256 }) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fsu-oj-ide-'));
  try {
    const compiled = await compileCode(language, code, workDir, enableO2);
    if (!compiled.ok) {
      return {
        status: 'CE',
        compileOutput: compiled.error,
        stdout: '',
        stderr: '',
        timeMs: 0,
        memoryKb: 0,
        exitCode: -1
      };
    }

    const inPath = path.join(workDir, 'custom.in');
    fs.writeFileSync(inPath, stdin, 'utf8');
    const lang = LANG_MAP.get(language);
    const effectiveTime = Math.max(timeLimitMs, (lang?.timeMultiplier || 1) * 1500);
    const run = await execWithRunner(compiled.runCmd, inPath, workDir, effectiveTime, memoryLimitMb, compiled.isCompiled);

    let status = 'OK';
    if (run.meta.timedOut || run.meta.cpuMs > effectiveTime) status = 'TLE';
    else if (run.meta.mle) status = 'MLE';
    else if (run.meta.signal !== 0 || run.meta.exitCode !== 0) status = 'RE';

    return {
      status,
      compileOutput: '',
      stdout: run.stdout,
      stderr: run.stderr,
      timeMs: Math.max(1, run.meta.cpuMs),
      wallMs: run.meta.wallMs,
      memoryKb: run.meta.maxRssKb,
      exitCode: run.meta.exitCode,
      signal: run.meta.signal
    };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

async function judgeSubmission({ problem, testdataDir, language, code, enableO2 = false, onProgress }) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fsu-oj-judge-'));
  try {
    const compiled = await compileCode(language, code, workDir, enableO2);
    if (!compiled.ok) {
      return {
        status: 'CE',
        score: 0,
        totalTimeMs: 0,
        maxMemoryKb: 0,
        compileOutput: compiled.error,
        cases: []
      };
    }

    const lang = LANG_MAP.get(language);
    const baseTimeLimit = problem.timeLimitMs || 1000;
    const effectiveTimeLimit = Math.max(baseTimeLimit, baseTimeLimit * (lang?.timeMultiplier || 1));
    const memoryLimitMb = problem.memoryLimitMb || 128;

    const files = fs.readdirSync(testdataDir);
    const caseIds = files
      .filter((f) => /^\d+\.in$/.test(f))
      .map((f) => parseInt(f, 10))
      .sort((a, b) => a - b);

    const cases = [];
    let passed = 0;
    let totalTimeMs = 0;
    let maxMemoryKb = 0;
    let firstFailStatus = null;
    let consecutiveTle = 0;

    for (const cid of caseIds) {
      onProgress?.(cases.length, caseIds.length);
      const inPath = path.join(testdataDir, `${cid}.in`);
      const outPath = path.join(testdataDir, `${cid}.out`);
      const expected = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : '';
      const inputRaw = fs.readFileSync(inPath, 'utf8');

      // Protect shared 20-user judge slots from infinite loops holding a worker for 15+ seconds
      if (consecutiveTle >= 3) {
        cases.push({
          id: cid,
          status: 'TLE',
          score: 0,
          timeMs: effectiveTimeLimit,
          memoryKb: 0,
          message: 'Time Limit Exceeded (连续超时，已快速跳过剩余测试点).',
          inputPreview: truncatePreview(inputRaw.trim(), 240),
          expectedPreview: truncatePreview(expected.trim(), 240),
          actualPreview: '',
          stderrPreview: ''
        });
        continue;
      }

      const run = await execWithRunner(
        compiled.runCmd,
        inPath,
        workDir,
        effectiveTimeLimit,
        memoryLimitMb,
        compiled.isCompiled
      );

      const usedTime = Math.max(1, run.meta.cpuMs);
      const usedMem = Math.max(0, run.meta.maxRssKb);
      totalTimeMs += usedTime;
      if (usedMem > maxMemoryKb) maxMemoryKb = usedMem;

      let status = 'AC';
      let message = 'Accepted.';

      if (run.meta.timedOut || run.meta.cpuMs > effectiveTimeLimit) {
        status = 'TLE';
        consecutiveTle++;
        message = `Time Limit Exceeded (limit ${effectiveTimeLimit}ms).`;
      } else if (run.meta.mle) {
        status = 'MLE';
        consecutiveTle = 0;
        message = `Memory Limit Exceeded (${usedMem}KB > ${memoryLimitMb * 1024}KB).`;
      } else if (run.meta.signal !== 0) {
        status = 'RE';
        consecutiveTle = 0;
        message = `Runtime Error. Terminated by signal ${run.meta.signal}.`;
      } else if (run.meta.exitCode !== 0) {
        status = 'RE';
        consecutiveTle = 0;
        const errHint = run.stderr ? ` ${truncatePreview(run.stderr.trim(), 120)}` : '';
        message = `Runtime Error. Exit code ${run.meta.exitCode}.${errHint}`;
      } else {
        consecutiveTle = 0;
        const cmp =
          problem.checker === 'float_tokens'
            ? compareFloatTokens(expected, run.stdout, problem.eps || 1e-4)
            : compareStandard(expected, run.stdout);
        if (cmp.ok) {
          status = 'AC';
          message = cmp.message;
        } else {
          status = 'WA';
          message = cmp.message;
        }
      }

      if (status === 'AC') passed++;
      else if (!firstFailStatus) firstFailStatus = status;

      cases.push({
        id: cid,
        status,
        score: status === 'AC' ? Math.floor(100 / caseIds.length) : 0,
        timeMs: usedTime,
        memoryKb: usedMem,
        message,
        inputPreview: truncatePreview(inputRaw.trim(), 240),
        expectedPreview: truncatePreview(expected.trim(), 240),
        actualPreview: truncatePreview(run.stdout.trim(), 240),
        stderrPreview: truncatePreview(run.stderr.trim(), 200)
      });
    }

    const score = caseIds.length > 0 ? Math.round((passed / caseIds.length) * 100) : 0;
    const overallStatus = passed === caseIds.length && caseIds.length > 0 ? 'AC' : firstFailStatus || 'WA';

    return {
      status: overallStatus,
      score,
      passedCount: passed,
      totalCases: caseIds.length,
      totalTimeMs,
      maxMemoryKb,
      compileOutput: '',
      cases
    };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

module.exports = {
  LANGUAGES,
  LANG_MAP,
  judgeSubmission,
  runCustomCode
};
