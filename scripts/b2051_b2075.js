// Luogu Beginner Bank B2051 - B2075 (25 problems)

function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function randInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

const PROBLEMS_B2051_B2075 = [
  {
    id: 'B2051',
    title: '点和正方形的关系',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '几何'],
    description: '有一个正方形，四个顶点的坐标分别为 $(1, -1)$、$(1, 1)$、$(-1, -1)$、$(-1, 1)$（$x$ 为横轴，$y$ 为纵轴）。写一个程序，判断给定整点 $(x, y)$ 是否在这个正方形内（包括正方形边界）。若在，输出 `yes`，否则输出 `no`。',
    inputFormat: '一行两个整数 $x, y$，用空格隔开（$-10^4 \\le x, y \\le 10^4$）。',
    outputFormat: '输出 `yes` 或 `no`。',
    samples: [{ input: '1 1', output: 'yes' }],
    hint: '点在正方形内（含边界）当且仅当 `-1 <= x && x <= 1 && -1 <= y && y <= 1`。注意输出为小写 `yes` / `no`。',
    solution: {
      approach: '判断 `abs(x) <= 1 && abs(y) <= 1`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int x, y;
    cin >> x >> y;
    cout << (x >= -1 && x <= 1 && y >= -1 && y <= 1 ? "yes" : "no") << "\\n";
    return 0;
}`,
      python: `x, y = map(int, input().split())
print("yes" if -1 <= x <= 1 and -1 <= y <= 1 else "no")`
    },
    genInputs: () => ['1 1', '0 0', '-1 -1', '1 -1', '-1 1', '2 0', '0 -2', '2 2', '-1 0', '10 -10'],
    solve: (inp) => {
      const [x, y] = inp.trim().split(/\s+/).map(Number);
      return x >= -1 && x <= 1 && y >= -1 && y <= 1 ? 'yes' : 'no';
    }
  },
  {
    id: 'B2052',
    title: '简单计算器',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '模拟'],
    description: '一个最简单的整数计算器，支持 `+`、`-`、`*`、`/` 四种运算（除法为整数向零取整）。\n- 如果出现除数为 $0$ 的情况，输出 `Divided by zero!`；\n- 如果出现无效的操作符（即不为 `+`、`-`、`*`、`/` 之一），输出 `Invalid operator!`；\n- 否则输出计算结果。',
    inputFormat: '一行三个数据：两个整数 $a, b$ 和一个字符 $c$，用空格隔开。',
    outputFormat: '一行结果或错误提示。',
    samples: [{ input: '1 2 +', output: '3' }],
    hint: '使用 `switch` 或 `if / else if` 分类讨论，注意区分除数为 0 与非法运算符。',
    solution: {
      approach: '按操作符分支处理，除法先判除数为零。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b; char c;
    cin >> a >> b >> c;
    if (c == '+') cout << a + b << "\\n";
    else if (c == '-') cout << a - b << "\\n";
    else if (c == '*') cout << a * b << "\\n";
    else if (c == '/') {
        if (b == 0) cout << "Divided by zero!\\n";
        else cout << a / b << "\\n";
    } else cout << "Invalid operator!\\n";
    return 0;
}`,
      python: `a, b, c = input().split()
a, b = int(a), int(b)
if c == '+': print(a + b)
elif c == '-': print(a - b)
elif c == '*': print(a * b)
elif c == '/': print("Divided by zero!" if b == 0 else int(a / b))
else: print("Invalid operator!")`
    },
    genInputs: () => ['1 2 +', '10 3 -', '6 7 *', '10 3 /', '10 0 /', '5 2 %', '-7 3 /', '0 5 /', '100 -25 /', '4 5 ^'],
    solve: (inp) => {
      const [as, bs, c] = inp.trim().split(/\s+/);
      const a = BigInt(as), b = BigInt(bs);
      if (c === '+') return (a + b).toString();
      if (c === '-') return (a - b).toString();
      if (c === '*') return (a * b).toString();
      if (c === '/') return b === 0n ? 'Divided by zero!' : (a / b).toString();
      return 'Invalid operator!';
    }
  },
  {
    id: 'B2053',
    title: '求一元二次方程',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '数学'],
    description: '利用公式求一元二次方程 $ax^2 + bx + c = 0$（$a \\ne 0$）的实数根，设判别式 $\\Delta = b^2 - 4ac$：\n- 若 $\\Delta = 0$（两个相等实根），输出 `x1=x2=...`；\n- 若 $\\Delta > 0$（两个不等实根），按从小到大顺序输出 `x1=...;x2=...`（即 $x_1 < x_2$）；\n- 若 $\\Delta < 0$（无实根），输出 `No answer!`。\n\n所有实根均保留小数点后 $5$ 位，等号和分号前后均**不加空格**。',
    inputFormat: '一行三个浮点数 $a, b, c$（$a \\ne 0$），用空格隔开。',
    outputFormat: '一行按上述精确格式输出的方程解。',
    samples: [
      { input: '1 2 1', output: 'x1=x2=-1.00000' },
      { input: '1 -3 2', output: 'x1=1.00000;x2=2.00000' },
      { input: '1 1 1', output: 'No answer!' }
    ],
    hint: '当 $a < 0$ 时，`(-b - sqrt(d)) / (2*a)` 可能比 `(-b + sqrt(d)) / (2*a)` 更大，因此算出两根后务必判断 `if (x1 > x2) swap(x1, x2)`；同时注意避免输出 `-0.00000`。',
    solution: {
      approach: '计算判别式 $\\Delta = b^2 - 4ac$，按三类情况格式化输出，并确保 $x_1 < x_2$。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double a, b, c;
    cin >> a >> b >> c;
    double d = b * b - 4.0 * a * c;
    auto fixZero = [](double v) { return fabs(v) < 1e-12 ? 0.0 : v; };
    if (fabs(d) < 1e-12) {
        double x = fixZero(-b / (2.0 * a));
        printf("x1=x2=%.5f\\n", x);
    } else if (d > 0) {
        double x1 = fixZero((-b - sqrt(d)) / (2.0 * a));
        double x2 = fixZero((-b + sqrt(d)) / (2.0 * a));
        if (x1 > x2) swap(x1, x2);
        printf("x1=%.5f;x2=%.5f\\n", x1, x2);
    } else {
        printf("No answer!\\n");
    }
    return 0;
}`,
      python: `import math
a, b, c = map(float, input().split())
d = b * b - 4 * a * c
fix = lambda v: 0.0 if abs(v) < 1e-12 else v
if abs(d) < 1e-12:
    print(f"x1=x2={fix(-b / (2 * a)):.5f}")
elif d > 0:
    x1 = fix((-b - math.sqrt(d)) / (2 * a))
    x2 = fix((-b + math.sqrt(d)) / (2 * a))
    if x1 > x2: x1, x2 = x2, x1
    print(f"x1={x1:.5f};x2={x2:.5f}")
else:
    print("No answer!")`
    },
    genInputs: () => ['1 2 1', '1 -3 2', '1 1 1', '1 0 -4', '-1 3 -2', '2 -4 2', '1 5 6', '1 -1 -1', '3 2 5', '4 0 0'],
    solve: (inp) => {
      const [a, b, c] = inp.trim().split(/\s+/).map(Number);
      const d = b * b - 4 * a * c;
      const fix = (v) => (Math.abs(v) < 1e-12 ? 0 : v);
      if (Math.abs(d) < 1e-12) return `x1=x2=${fix(-b / (2 * a)).toFixed(5)}`;
      if (d > 0) {
        let x1 = fix((-b - Math.sqrt(d)) / (2 * a));
        let x2 = fix((-b + Math.sqrt(d)) / (2 * a));
        if (x1 > x2) [x1, x2] = [x2, x1];
        return `x1=${x1.toFixed(5)};x2=${x2.toFixed(5)}`;
      }
      return 'No answer!';
    }
  },
  {
    id: 'B2054',
    title: '求平均年龄',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '浮点数'],
    description: '班上有学生若干名，给出每名学生的年龄（整数），求班上所有学生的平均年龄，保留到小数点后两位。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 100$），表示学生人数。\n接下来 $n$ 行，每行一个整数表示一名学生的年龄（$15 \\le a_i \\le 25$）。',
    outputFormat: '一行一个实数，表示平均年龄，保留 $2$ 位小数。',
    samples: [{ input: '2\n18\n17', output: '17.50' }],
    hint: '循环累加所有年龄后除以 `(double)n`。',
    solution: {
      approach: '读入 $n$ 个整数求和，除以 $n$ 保留两位小数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n, x;
    double sum = 0;
    cin >> n;
    for (int i = 0; i < n; i++) { cin >> x; sum += x; }
    printf("%.2f\\n", sum / n);
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
print(f"{sum(d[1:1+d[0]]) / d[0]:.2f}")`
    },
    genInputs: () => {
      const rng = seededRng(2054);
      const cases = ['2\n18\n17', '1\n20', '3\n18\n19\n20', '5\n15\n15\n15\n15\n15'];
      for (const n of [10, 20, 35, 50, 80, 100]) {
        cases.push(`${n}\n${Array.from({ length: n }, () => randInt(rng, 15, 25)).join('\n')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0];
      return (nums.slice(1, 1 + n).reduce((a, b) => a + b, 0) / n).toFixed(2);
    }
  },
  {
    id: 'B2055',
    title: '均值',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '浮点数'],
    description: '给出一组包含 $n$ 个浮点数的样本，请计算这组样本数据的均值（平均值）。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 100$）。\n第二行 $n$ 个绝对值不超过 $1000$ 的浮点数，用空格隔开。',
    outputFormat: '一行一个实数，表示样本均值，保留小数点后 $4$ 位。',
    samples: [{ input: '2\n1.0 3.0', output: '2.0000' }],
    hint: '使用 `double` 累加求和，输出保留 4 位小数。',
    solution: {
      approach: '读入 $n$ 个实数求平均值，保留 4 位小数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; double x, sum = 0;
    cin >> n;
    for (int i = 0; i < n; i++) { cin >> x; sum += x; }
    printf("%.4f\\n", sum / n);
    return 0;
}`,
      python: `import sys
d = sys.stdin.read().split()
n = int(d[0])
arr = list(map(float, d[1:1+n]))
print(f"{sum(arr) / n:.4f}")`
    },
    genInputs: () => {
      const rng = seededRng(2055);
      const cases = ['2\n1.0 3.0', '1\n5.5', '3\n1.1 2.2 3.3', '4\n-1.5 1.5 -2.5 2.5'];
      for (const n of [5, 10, 20, 40, 75, 100]) {
        const arr = Array.from({ length: n }, () => (randInt(rng, -5000, 5000) / 10).toFixed(1));
        cases.push(`${n}\n${arr.join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0];
      return (nums.slice(1, 1 + n).reduce((a, b) => a + b, 0) / n).toFixed(4);
    }
  },
  {
    id: 'B2056',
    title: '求整数的和与均值',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '浮点数', '佛大高频'],
    description: '读入 $n$ 个整数，求它们的总和以及平均值（保留小数点后 $5$ 位）。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 10^4$）。\n接下来 $n$ 行，每行一个整数（绝对值不超过 $10^4$）。',
    outputFormat: '一行两个数，依次为总和（整数）与均值（保留 $5$ 位小数），用单个空格隔开。',
    samples: [{ input: '4\n344\n222\n343\n222', output: '1131 282.75000' }],
    hint: '总和最大可达 $10^8$，使用 `long long` 存总和，均值用 `(double)sum / n` 计算并保留 5 位小数。',
    solution: {
      approach: '循环累加总和并计算均值。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; long long x, sum = 0;
    cin >> n;
    for (int i = 0; i < n; i++) { cin >> x; sum += x; }
    printf("%lld %.5f\\n", sum, (double)sum / n);
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
n = d[0]
s = sum(d[1:1+n])
print(f"{s} {s / n:.5f}")`
    },
    genInputs: () => {
      const rng = seededRng(2056);
      const cases = ['4\n344\n222\n343\n222', '1\n0', '3\n1\n2\n3', '2\n-10\n5'];
      for (const n of [10, 30, 100, 300, 1000, 2000]) {
        cases.push(`${n}\n${Array.from({ length: n }, () => randInt(rng, -10000, 10000)).join('\n')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0];
      const sum = nums.slice(1, 1 + n).reduce((a, b) => a + b, 0);
      return `${sum} ${(sum / n).toFixed(5)}`;
    }
  },
  {
    id: 'B2057',
    title: '最高的分数',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构'],
    description: '给出参加考试的 $n$ 名学生的成绩（$0 \\sim 100$ 的非负整数），请找出其中的最高分。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n < 100$）。\n第二行 $n$ 个非负整数，用空格隔开。',
    outputFormat: '一行一个整数，表示最高分。',
    samples: [{ input: '5\n85 78 90 99 60', output: '99' }],
    hint: '初始化 `ans = 0`，循环中不断执行 `ans = max(ans, x)`。',
    solution: {
      approach: '遍历所有成绩求最大值。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n, x, mx = 0;
    cin >> n;
    for (int i = 0; i < n; i++) { cin >> x; mx = max(mx, x); }
    cout << mx << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
print(max(d[1:1+d[0]]))`
    },
    genInputs: () => {
      const rng = seededRng(2057);
      const cases = ['5\n85 78 90 99 60', '1\n0', '3\n100 100 100', '4\n60 70 80 90'];
      for (const n of [10, 20, 30, 50, 70, 99]) {
        cases.push(`${n}\n${Array.from({ length: n }, () => randInt(rng, 0, 100)).join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      return String(Math.max(...nums.slice(1, 1 + nums[0])));
    }
  },
  {
    id: 'B2058',
    title: '奥运奖牌计数',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '模拟'],
    description: '某代表团共参加了 $n$ 天的奥运比赛，每天分别获得了若干枚金牌、银牌、铜牌。请统计该代表团获得的金牌总数、银牌总数、铜牌总数以及奖牌总计数量。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 17$）。\n接下来 $n$ 行，每行三个非负整数，分别表示当天获得的金、银、铜牌数。',
    outputFormat: '一行四个整数，依次为金牌总数、银牌总数、铜牌总数、总奖牌数，用空格隔开。',
    samples: [{ input: '3\n1 0 3\n3 1 0\n0 3 0', output: '4 4 3 11' }],
    hint: '分别维护三个累加器 `g, s, b`，最后输出 `g, s, b, g + s + b`。',
    solution: {
      approach: '循环累加金、银、铜牌数，最后加总输出四项结果。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n, g = 0, s = 0, b = 0;
    cin >> n;
    for (int i = 0; i < n; i++) {
        int x, y, z;
        cin >> x >> y >> z;
        g += x; s += y; b += z;
    }
    cout << g << " " << s << " " << b << " " << g + s + b << "\\n";
    return 0;
}`,
      python: `n = int(input())
g = s = b = 0
for _ in range(n):
    x, y, z = map(int, input().split())
    g += x; s += y; b += z
print(g, s, b, g + s + b)`
    },
    genInputs: () => {
      const rng = seededRng(2058);
      const cases = ['3\n1 0 3\n3 1 0\n0 3 0', '1\n0 0 0', '2\n5 5 5\n5 5 5', '4\n1 2 3\n4 5 6\n7 8 9\n0 0 1'];
      for (const n of [5, 7, 10, 12, 15, 17]) {
        const rows = [String(n)];
        for (let i = 0; i < n; i++) rows.push(`${randInt(rng, 0, 10)} ${randInt(rng, 0, 10)} ${randInt(rng, 0, 10)}`);
        cases.push(rows.join('\n'));
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0];
      let g = 0, s = 0, b = 0;
      for (let i = 0; i < n; i++) {
        g += nums[1 + i * 3];
        s += nums[2 + i * 3];
        b += nums[3 + i * 3];
      }
      return `${g} ${s} ${b} ${g + s + b}`;
    }
  },
  {
    id: 'B2059',
    title: '奇数求和',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '数学'],
    description: '计算非负整数 $m$ 到 $n$（包括 $m$ 和 $n$）之间的所有奇数的和。',
    inputFormat: '一行两个整数 $m, n$（$0 \\le m \\le n \\le 300$）。',
    outputFormat: '一行一个整数，表示区间 $[m, n]$ 内所有奇数之和。',
    samples: [{ input: '7 15', output: '55' }],
    hint: '枚举 `i` 从 `m` 到 `n`，如果 `i % 2 == 1` 就加入总和。',
    solution: {
      approach: '循环遍历 $[m, n]$，累加所有满足 `i % 2 == 1` 的数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int m, n, sum = 0;
    cin >> m >> n;
    for (int i = m; i <= n; i++) if (i % 2 == 1) sum += i;
    cout << sum << "\\n";
    return 0;
}`,
      python: `m, n = map(int, input().split())
print(sum(i for i in range(m, n + 1) if i % 2 == 1))`
    },
    genInputs: () => ['7 15', '0 0', '1 1', '2 2', '0 10', '1 100', '10 20', '100 300', '0 300', '299 300'],
    solve: (inp) => {
      const [m, n] = inp.trim().split(/\s+/).map(Number);
      let s = 0;
      for (let i = m; i <= n; i++) if (i % 2 === 1) s += i;
      return String(s);
    }
  },
  {
    id: 'B2060',
    title: '满足条件的数累加',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '数学'],
    description: '将正整数 $m$ 和 $n$ 之间（包括 $m$ 和 $n$）所有能被 $17$ 整除的数累加，并输出这个总和。',
    inputFormat: '一行两个正整数 $m, n$（$0 < m \\le n < 1000$）。',
    outputFormat: '一行一个整数，表示累加和。',
    samples: [{ input: '50 85', output: '204' }],
    hint: '区间 `[50, 85]` 中能被 17 整除的数为 `51, 68, 85`，和为 `204`。',
    solution: {
      approach: '枚举 `[m, n]`，判断 `i % 17 == 0` 后累加。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int m, n, sum = 0;
    cin >> m >> n;
    for (int i = m; i <= n; i++) if (i % 17 == 0) sum += i;
    cout << sum << "\\n";
    return 0;
}`,
      python: `m, n = map(int, input().split())
print(sum(i for i in range(m, n + 1) if i % 17 == 0))`
    },
    genInputs: () => ['50 85', '1 16', '17 17', '1 100', '18 33', '1 999', '500 600', '100 200', '34 51', '900 999'],
    solve: (inp) => {
      const [m, n] = inp.trim().split(/\s+/).map(Number);
      let s = 0;
      for (let i = m; i <= n; i++) if (i % 17 === 0) s += i;
      return String(s);
    }
  },
  {
    id: 'B2061',
    title: '整数的个数',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '统计'],
    description: '给定 $k$ 个正整数（每个数都在 $1$ 到 $10$ 之间），请统计其中数字 $1$、$5$ 和 $10$ 各自出现的次数。',
    inputFormat: '第一行一个正整数 $k$（$1 < k < 100$）。\n第二行 $k$ 个正整数，用空格隔开。',
    outputFormat: '共 $3$ 行，依次输出 $1$、$5$、$10$ 出现的次数。',
    samples: [{ input: '5\n1 5 8 10 5', output: '1\n2\n1' }],
    hint: '定义三个计数器变量 `c1, c5, c10` 分别统计即可。',
    solution: {
      approach: '循环读入并统计 1、5、10 的出现次数，分三行输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int k, x, c1 = 0, c5 = 0, c10 = 0;
    cin >> k;
    while (k--) {
        cin >> x;
        if (x == 1) c1++;
        else if (x == 5) c5++;
        else if (x == 10) c10++;
    }
    cout << c1 << "\\n" << c5 << "\\n" << c10 << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
arr = d[1:1+d[0]]
print(arr.count(1))
print(arr.count(5))
print(arr.count(10))`
    },
    genInputs: () => {
      const rng = seededRng(2061);
      const cases = ['5\n1 5 8 10 5', '3\n2 3 4', '4\n1 1 1 1', '6\n10 5 1 10 5 1'];
      for (const n of [10, 20, 35, 50, 75, 99]) {
        cases.push(`${n}\n${Array.from({ length: n }, () => randInt(rng, 1, 10)).join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const arr = nums.slice(1, 1 + nums[0]);
      return `${arr.filter((x) => x === 1).length}\n${arr.filter((x) => x === 5).length}\n${arr.filter((x) => x === 10).length}`;
    }
  },
  {
    id: 'B2062',
    title: '乘方计算',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '数学'],
    description: '给出一个整数 $a$ 和一个正整数 $n$，求乘方 $a^n$ 的值（题目保证最终结果绝对值不超过 $10^6$）。',
    inputFormat: '一行两个整数 $a, n$（$-10^6 \\le a \\le 10^6$，$1 \\le n \\le 10^4$）。',
    outputFormat: '一行一个整数，表示 $a^n$。',
    samples: [{ input: '2 3', output: '8' }],
    hint: '使用循环连乘 $n$ 次（若 $a = 0, 1, -1$ 也可以直接循环或特判），避免使用 `pow` 可能引入的浮点舍入误差。',
    solution: {
      approach: '用 `long long` 迭代连乘计算整数幂。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, n, ans = 1;
    cin >> a >> n;
    for (int i = 0; i < n; i++) ans *= a;
    cout << ans << "\\n";
    return 0;
}`,
      python: `a, n = map(int, input().split())
print(a ** n)`
    },
    genInputs: () => ['2 3', '3 5', '-2 3', '-2 4', '1 10000', '-1 9999', '-1 10000', '0 500', '10 6', '100 3'],
    solve: (inp) => {
      const [a, n] = inp.trim().split(/\s+/).map(BigInt);
      return (a ** n).toString();
    }
  },
  {
    id: 'B2063',
    title: '人口增长问题',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '浮点数'],
    description: '现有某地区人口基数为 $x$ 亿人，假设每年以 $0.1\\%$ 的增长率递增，请问 $n$ 年后该地区共有多少亿人口？',
    inputFormat: '一行两个正整数 $x, n$（$1 \\le x \\le 100$，$1 \\le n \\le 100$）。',
    outputFormat: '一行一个实数，表示 $n$ 年后的人口数（单位：亿），保留小数点后 $4$ 位。',
    samples: [{ input: '13 10', output: '13.1306' }],
    hint: '每年乘以 `1.001`，循环乘 $n$ 次即可。',
    solution: {
      approach: '令 `ans = x`，循环 $n$ 次执行 `ans *= 1.001`，保留 4 位小数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double x; int n;
    cin >> x >> n;
    for (int i = 0; i < n; i++) x *= 1.001;
    printf("%.4f\\n", x);
    return 0;
}`,
      python: `x, n = map(int, input().split())
ans = float(x)
for _ in range(n):
    ans *= 1.001
print(f"{ans:.4f}")`
    },
    genInputs: () => ['13 10', '1 1', '14 20', '10 50', '100 100', '5 10', '20 15', '50 30', '8 100', '13 1'],
    solve: (inp) => {
      const [x, n] = inp.trim().split(/\s+/).map(Number);
      let ans = x;
      for (let i = 0; i < n; i++) ans *= 1.001;
      return ans.toFixed(4);
    }
  },
  {
    id: 'B2064',
    title: '斐波那契数列',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '递推', '佛大高频'],
    description: '斐波那契数列定义为：$F_1 = 1, F_2 = 1$，且 $F_k = F_{k-1} + F_{k-2}$（$k \\ge 3$）。\n现有 $n$ 组询问，每组询问给出一个正整数 $a$，请输出斐波那契数列的第 $a$ 项 $F_a$。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 100$），表示测试数据组数。\n接下来 $n$ 行，每行一个正整数 $a$（$1 \\le a \\le 30$）。',
    outputFormat: '共 $n$ 行，每行输出对应询问的斐波那契数。',
    samples: [{ input: '4\n5\n2\n19\n1', output: '5\n1\n4181\n1' }],
    hint: '先预处理出 `f[1..30]`，再对每组询问直接 $O(1)$ 输出 `f[a]`。',
    solution: {
      approach: '预处理前 30 项斐波那契数，逐个回答查询。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int f[35] = {0, 1, 1};
    for (int i = 3; i <= 30; i++) f[i] = f[i - 1] + f[i - 2];
    int n, a;
    cin >> n;
    while (n--) { cin >> a; cout << f[a] << "\\n"; }
    return 0;
}`,
      python: `import sys
f = [0, 1, 1]
for i in range(3, 31): f.append(f[-1] + f[-2])
d = list(map(int, sys.stdin.read().split()))
for a in d[1:1+d[0]]:
    print(f[a])`
    },
    genInputs: () => [
      '4\n5\n2\n19\n1',
      '1\n30',
      '5\n1\n2\n3\n4\n5',
      '3\n10\n20\n30',
      '6\n6\n7\n8\n9\n10\n11',
      '2\n28\n29',
      '10\n1\n3\n5\n7\n9\n11\n13\n15\n17\n19',
      '10\n2\n4\n6\n8\n10\n12\n14\n16\n18\n20',
      '5\n25\n26\n27\n28\n29',
      '8\n30\n1\n15\n22\n13\n7\n2\n24'
    ],
    solve: (inp) => {
      const f = [0, 1, 1];
      for (let i = 3; i <= 30; i++) f[i] = f[i - 1] + f[i - 2];
      const nums = inp.trim().split(/\s+/).map(Number);
      return nums.slice(1, 1 + nums[0]).map((a) => f[a]).join('\n');
    }
  },
  {
    id: 'B2065',
    title: '鸡尾酒疗法',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '浮点数'],
    description: '共有 $n$ 组临床对照实验数据，第 $1$ 组为标准鸡尾酒疗法，其余 $n - 1$ 组为改进疗法。每组数据给出总病例数和有效病例数，有效率 $=$ 有效病例数 $/$ 总病例数。\n\n记鸡尾酒疗法的有效率为 $x$，某改进疗法的有效率为 $y$：\n- 如果 $y - x > 0.05$（即高出 5% 以上），输出 `better`；\n- 如果 $x - y > 0.05$（即低 5% 以上），输出 `worse`；\n- 否则输出 `same`。',
    inputFormat: '第一行一个整数 $n$（$1 < n \\le 20$）。\n接下来 $n$ 行，每行两个正整数：总病例数（不超过 $10^4$）和有效病例数。',
    outputFormat: '共 $n - 1$ 行，依次对应每种改进疗法的评估结果。',
    samples: [{ input: '5\n125 99\n112 89\n145 99\n99 97\n123 98', output: 'same\nworse\nbetter\nsame' }],
    hint: '先计算第 1 组的基准有效率 `x = (double)b / a`，然后对后续 $n-1$ 组分别计算 `y` 并比较 `y - x > 0.05` 与 `x - y > 0.05`。',
    solution: {
      approach: '保存基准有效率后逐组比较差值是否超过 0.05。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; double a, b;
    cin >> n >> a >> b;
    double x = b / a;
    for (int i = 1; i < n; i++) {
        cin >> a >> b;
        double y = b / a;
        if (y - x > 0.05) cout << "better\\n";
        else if (x - y > 0.05) cout << "worse\\n";
        else cout << "same\\n";
    }
    return 0;
}`,
      python: `n = int(input())
a, b = map(float, input().split())
x = b / a
for _ in range(n - 1):
    a, b = map(float, input().split())
    y = b / a
    if y - x > 0.05: print("better")
    elif x - y > 0.05: print("worse")
    else: print("same")`
    },
    genInputs: () => {
      const rng = seededRng(2065);
      const cases = [
        '5\n125 99\n112 89\n145 99\n99 97\n123 98',
        '2\n100 50\n100 60',
        '2\n100 50\n100 40',
        '4\n100 50\n100 55\n100 45\n100 50'
      ];
      for (const n of [5, 8, 10, 12, 15, 20]) {
        const rows = [String(n), '200 120'];
        for (let i = 1; i < n; i++) {
          const tot = randInt(rng, 50, 500);
          const eff = randInt(rng, Math.floor(tot * 0.3), Math.floor(tot * 0.95));
          rows.push(`${tot} ${eff}`);
        }
        cases.push(rows.join('\n'));
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0];
      const x = nums[2] / nums[1];
      const out = [];
      for (let i = 1; i < n; i++) {
        const y = nums[2 + i * 2] / nums[1 + i * 2];
        if (y - x > 0.05) out.push('better');
        else if (x - y > 0.05) out.push('worse');
        else out.push('same');
      }
      return out.join('\n');
    }
  },
  {
    id: 'B2066',
    title: '救援',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '几何', '模拟'],
    description: '救生船从大本营 $(0, 0)$ 出发，依次营救 $n$ 个屋顶上的人并送回大本营。救生船航行速度为 $50$ 米/分钟，每人上船需要 $1$ 分钟，下船需要 $0.5$ 分钟。\n\n给出每个屋顶的直角坐标 $(x, y)$（单位：米）和该屋顶上的人数 $p$，请计算将所有人全部救回大本营一共需要多少分钟（结果向上取整为整数）。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 100$）。\n接下来 $n$ 行，每行两个实数 $x, y$ 和一个正整数 $p$。',
    outputFormat: '一行一个整数，表示总救援分钟数（向上取整）。',
    samples: [{ input: '1\n30 40 3', output: '7' }],
    hint: '单个屋顶耗时为 $2 \\times \\frac{\\sqrt{x^2 + y^2}}{50} + 1.5 \\times p$，先对所有屋顶累加总浮点时间，**最后统一向上取整** `ceil(total)`！',
    solution: {
      approach: '累加所有屋顶的往返航行时间与上下船时间，最后调用 `ceil` 取整输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    double total = 0;
    for (int i = 0; i < n; i++) {
        double x, y; int p;
        cin >> x >> y >> p;
        total += 2.0 * hypot(x, y) / 50.0 + 1.5 * p;
    }
    cout << (long long)ceil(total) << "\\n";
    return 0;
}`,
      python: `import math
n = int(input())
total = 0.0
for _ in range(n):
    x, y, p = input().split()
    x, y, p = float(x), float(y), int(p)
    total += 2.0 * math.hypot(x, y) / 50.0 + 1.5 * p
print(math.ceil(total))`
    },
    genInputs: () => {
      const rng = seededRng(2066);
      const cases = ['1\n30 40 3', '1\n0 50 2', '2\n30 40 1\n60 80 2', '1\n10 0 1'];
      for (const n of [3, 5, 10, 20, 50, 100]) {
        const rows = [String(n)];
        for (let i = 0; i < n; i++) rows.push(`${randInt(rng, -500, 500)} ${randInt(rng, -500, 500)} ${randInt(rng, 1, 20)}`);
        cases.push(rows.join('\n'));
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0];
      let total = 0;
      for (let i = 0; i < n; i++) {
        const x = nums[1 + i * 3], y = nums[2 + i * 3], p = nums[3 + i * 3];
        total += (2 * Math.hypot(x, y)) / 50 + 1.5 * p;
      }
      return String(Math.ceil(total));
    }
  },
  {
    id: 'B2067',
    title: '药房管理',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '模拟'],
    description: '某药房当天库存共有 $m$ 份药品。依次有 $n$ 位病人前来取药，每位病人需要 $a_i$ 份药品。如果当前剩余库存大于等于 $a_i$，则成功发药并扣减库存；否则拒绝该病人的请求（库存不变）。\n\n请问这一天共有多少位病人没有取上药？',
    inputFormat: '第一行一个正整数 $m$（库存总量）。\n第二行一个正整数 $n$（$1 \\le n \\le 100$，病人总数）。\n第三行 $n$ 个正整数，依次表示每位病人希望取走的药品数量。',
    outputFormat: '一行一个整数，表示没有取上药的病人数。',
    samples: [{ input: '30\n6\n10 5 20 6 7 8', output: '2' }],
    hint: '按顺序模拟：够发就减库存，不够发就令拒绝人数加 1。',
    solution: {
      approach: '顺序模拟库存扣减并统计无法满足的人数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int m, n, x, refuse = 0;
    cin >> m >> n;
    for (int i = 0; i < n; i++) {
        cin >> x;
        if (m >= x) m -= x;
        else refuse++;
    }
    cout << refuse << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
m, n = d[0], d[1]
refuse = 0
for x in d[2:2+n]:
    if m >= x: m -= x
    else: refuse += 1
print(refuse)`
    },
    genInputs: () => {
      const rng = seededRng(2067);
      const cases = ['30\n6\n10 5 20 6 7 8', '10\n3\n4 4 4', '100\n4\n10 20 30 40', '5\n5\n6 7 8 9 10'];
      for (const [m, n] of [[50, 10], [100, 20], [200, 40], [300, 60], [500, 80], [1000, 100]]) {
        cases.push(`${m}\n${n}\n${Array.from({ length: n }, () => randInt(rng, 1, 30)).join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      let m = nums[0];
      const n = nums[1];
      let ref = 0;
      for (let i = 0; i < n; i++) {
        const x = nums[2 + i];
        if (m >= x) m -= x;
        else ref++;
      }
      return String(ref);
    }
  },
  {
    id: 'B2068',
    title: '统计满足条件的 4 位数',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '数位拆解'],
    description: '给定若干个四位正整数，请统计其中满足以下条件的四位数个数：**个位数减去千位数、再减去百位数、再减去十位数的结果严格大于 $0$**。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 100$）。\n第二行 $n$ 个四位正整数，用空格隔开。',
    outputFormat: '一行一个整数，表示满足条件的四位数个数。',
    samples: [{ input: '5\n1234 1349 6119 2123 5017', output: '3' }],
    hint: '对四位数 $x$，千位 `x / 1000`、百位 `x / 100 % 10`、十位 `x / 10 % 10`、个位 `x % 10`，检查 `d - a - b - c > 0`。',
    solution: {
      approach: '逐个拆解四位数的各位数字并校验条件。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n, x, cnt = 0;
    cin >> n;
    while (n--) {
        cin >> x;
        int a = x / 1000, b = x / 100 % 10, c = x / 10 % 10, d = x % 10;
        if (d - a - b - c > 0) cnt++;
    }
    cout << cnt << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
ans = 0
for x in d[1:1+d[0]]:
    a, b, c, u = x // 1000, x // 100 % 10, x // 10 % 10, x % 10
    if u - a - b - c > 0: ans += 1
print(ans)`
    },
    genInputs: () => {
      const rng = seededRng(2068);
      const cases = ['5\n1234 1349 6119 2123 5017', '1\n1009', '3\n9999 8008 1114', '4\n1002 2003 3004 4005'];
      for (const n of [10, 20, 35, 50, 75, 100]) {
        cases.push(`${n}\n${Array.from({ length: n }, () => randInt(rng, 1000, 9999)).join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      let cnt = 0;
      for (const x of nums.slice(1, 1 + nums[0])) {
        const a = Math.floor(x / 1000), b = Math.floor(x / 100) % 10, c = Math.floor(x / 10) % 10, d = x % 10;
        if (d - a - b - c > 0) cnt++;
      }
      return String(cnt);
    }
  },
  {
    id: 'B2069',
    title: '求分数序列和',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '递推', '浮点数'],
    description: '有一个分数序列 $\\frac{q_1}{p_1}, \\frac{q_2}{p_2}, \\dots, \\frac{q_n}{p_n}$，其中 $p_1 = 1, q_1 = 2$，且满足递推关系 $q_{i+1} = q_i + p_i$，$p_{i+1} = q_i$（即 $\\frac{2}{1}, \\frac{3}{2}, \\frac{5}{3}, \\frac{8}{5}, \\dots$）。\n\n给定正整数 $n$，请计算这个分数序列前 $n$ 项的和。',
    inputFormat: '一行一个正整数 $n$（$1 \\le n \\le 30$）。',
    outputFormat: '一行一个实数，表示前 $n$ 项之和，保留小数点后 $4$ 位。',
    samples: [{ input: '2', output: '3.5000' }],
    hint: '更新 `p` 和 `q` 时记得使用临时变量保存旧的 `q`。',
    solution: {
      approach: '循环 $n$ 次累加 `q / p` 并递推更新分子分母。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    double p = 1, q = 2, sum = 0;
    for (int i = 0; i < n; i++) {
        sum += q / p;
        double nq = q + p;
        p = q; q = nq;
    }
    printf("%.4f\\n", sum);
    return 0;
}`,
      python: `n = int(input())
p, q, s = 1.0, 2.0, 0.0
for _ in range(n):
    s += q / p
    p, q = q, q + p
print(f"{s:.4f}")`
    },
    genInputs: () => ['2', '1', '3', '5', '10', '15', '20', '25', '28', '30'],
    solve: (inp) => {
      const n = Number(inp.trim());
      let p = 1, q = 2, s = 0;
      for (let i = 0; i < n; i++) {
        s += q / p;
        [p, q] = [q, q + p];
      }
      return s.toFixed(4);
    }
  },
  {
    id: 'B2070',
    title: '计算分数加减表达式的值',
    listId: 'list-4',
    difficulty: '入门',
    tags: ['循环结构', '浮点数'],
    description: '输入正整数 $n$，计算交替级数：\n$$S = 1 - \\frac{1}{2} + \\frac{1}{3} - \\frac{1}{4} + \\dots + (-1)^{n-1}\\frac{1}{n}$$',
    inputFormat: '一行一个正整数 $n$（$1 \\le n \\le 1000$）。',
    outputFormat: '一行一个实数，表示表达式的值，保留小数点后 $4$ 位。',
    samples: [{ input: '2', output: '0.5000' }],
    hint: '奇数项加 `1.0 / i`，偶数项减 `1.0 / i`。',
    solution: {
      approach: '循环 `1..n`，按奇偶决定正负号累加 `1.0 / i`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    double sum = 0;
    for (int i = 1; i <= n; i++) sum += (i % 2 ? 1.0 : -1.0) / i;
    printf("%.4f\\n", sum);
    return 0;
}`,
      python: `n = int(input())
print(f"{sum((1.0 if i % 2 else -1.0) / i for i in range(1, n + 1)):.4f}")`
    },
    genInputs: () => ['2', '1', '3', '4', '10', '50', '100', '300', '500', '1000'],
    solve: (inp) => {
      const n = Number(inp.trim());
      let s = 0;
      for (let i = 1; i <= n; i++) s += (i % 2 === 1 ? 1 : -1) / i;
      return s.toFixed(4);
    }
  },
  {
    id: 'B2071',
    title: '余数相同问题',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '数论'],
    description: '已知三个正整数 $a, b, c$。现有一个大于 $1$ 的整数 $x$，将其作为除数分别除 $a, b, c$ 时，得到的余数都相同。\n\n请问满足上述条件的**最小**整数 $x$ 是多少？（数据保证有解）',
    inputFormat: '一行三个正整数 $a, b, c$（$1 \\le a, b, c \\le 10^6$）。',
    outputFormat: '一行一个整数，表示最小的 $x$（$x > 1$）。',
    samples: [{ input: '300 262 205', output: '19' }],
    hint: '从 $x = 2$ 开始从小到大枚举，找到第一个满足 `a % x == b % x && b % x == c % x` 的 $x$ 输出即可。',
    solution: {
      approach: '从 2 开始枚举除数 $x$，首次满足三者同余时立即输出结束。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int a, b, c;
    cin >> a >> b >> c;
    for (int x = 2; ; x++) {
        if (a % x == b % x && b % x == c % x) {
            cout << x << "\\n";
            break;
        }
    }
    return 0;
}`,
      python: `a, b, c = map(int, input().split())
x = 2
while not (a % x == b % x == c % x):
    x += 1
print(x)`
    },
    genInputs: () => ['300 262 205', '10 14 22', '5 5 5', '7 13 19', '100 121 142', '1000 1017 1034', '23 40 57', '50 95 140', '999 1009 1019', '4 10 16'],
    solve: (inp) => {
      const [a, b, c] = inp.trim().split(/\s+/).map(Number);
      for (let x = 2; ; x++) {
        if (a % x === b % x && b % x === c % x) return String(x);
      }
    }
  },
  {
    id: 'B2072',
    title: '分苹果',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '数学'],
    description: '把一堆苹果分给 $n$ 个小朋友，要求每个小朋友至少分到 $1$ 个苹果，并且任意两个小朋友分到的苹果数都**不相同**。请问至少需要准备多少个苹果？',
    inputFormat: '一行一个正整数 $n$（$1 \\le n \\le 100$）。',
    outputFormat: '一行一个整数，表示最少需要的苹果总数。',
    samples: [{ input: '8', output: '36' }],
    hint: '让 $n$ 个小朋友依次拿到 $1, 2, 3, \\dots, n$ 个苹果即可，总数为 $\\frac{n(n+1)}{2}$。',
    solution: {
      approach: '计算等差数列和 `n * (n + 1) / 2`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    cout << n * (n + 1) / 2 << "\\n";
    return 0;
}`,
      python: `n = int(input())
print(n * (n + 1) // 2)`
    },
    genInputs: () => ['8', '1', '2', '3', '10', '20', '50', '75', '99', '100'],
    solve: (inp) => {
      const n = Number(inp.trim());
      return String((n * (n + 1)) / 2);
    }
  },
  {
    id: 'B2073',
    title: '求小数的某一位',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '模拟', '数学'],
    description: '将分数 $\\frac{a}{b}$ 化为小数，求小数点后第 $n$ 位上的数字（$0 \\sim 9$）。',
    inputFormat: '一行三个正整数 $a, b, n$（$1 \\le a, b \\le 100$，$1 \\le n \\le 10^4$）。',
    outputFormat: '一行一个数字，表示小数点后第 $n$ 位。',
    samples: [{ input: '1 2 1', output: '5' }],
    hint: '因为 $n$ 可达 $10^4$，不能直接用 `double` 除法！请模拟小学竖式除法：先令 `r = a % b`，循环 $n$ 次，每步 `r *= 10`，该位数字为 `r / b`，新余数 `r %= b`。',
    solution: {
      approach: '模拟竖式长除法迭代 $n$ 次，输出第 $n$ 次得到的商位数字。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int a, b, n;
    cin >> a >> b >> n;
    int r = a % b, digit = 0;
    for (int i = 0; i < n; i++) {
        r *= 10;
        digit = r / b;
        r %= b;
    }
    cout << digit << "\\n";
    return 0;
}`,
      python: `a, b, n = map(int, input().split())
r = a % b
digit = 0
for _ in range(n):
    r *= 10
    digit = r // b
    r %= b
print(digit)`
    },
    genInputs: () => ['1 2 1', '1 2 2', '1 3 100', '1 7 6', '1 7 7', '22 7 1000', '5 8 3', '13 17 5000', '99 100 2', '1 97 10000'],
    solve: (inp) => {
      const [a, b, n] = inp.trim().split(/\s+/).map(Number);
      let r = a % b, d = 0;
      for (let i = 0; i < n; i++) {
        r *= 10;
        d = Math.floor(r / b);
        r %= b;
      }
      return String(d);
    }
  },
  {
    id: 'B2074',
    title: '计算星期几',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '数论', '模拟'],
    description: '假设今天是星期日，那么经过 $a^b$ 天之后是星期几？请输出对应的英文星期单词（`Sunday`、`Monday`、`Tuesday`、`Wednesday`、`Thursday`、`Friday`、`Saturday`）。',
    inputFormat: '一行两个正整数 $a, b$（$0 < a \\le 100$，$0 < b \\le 10^4$）。',
    outputFormat: '一行对应的英文星期名称。',
    samples: [{ input: '3 2000', output: 'Tuesday' }],
    hint: '$a^b$ 会非常大，不能直接计算后取模！利用同余性质每乘一次就对 $7$ 取模：`res = (res * a) % 7`。',
    solution: {
      approach: '循环连乘并每步对 7 取模求 $a^b \\bmod 7$，映射为星期名称。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int a, b;
    cin >> a >> b;
    int r = 1;
    for (int i = 0; i < b; i++) r = (r * a) % 7;
    const string names[7] = {"Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"};
    cout << names[r] << "\\n";
    return 0;
}`,
      python: `a, b = map(int, input().split())
names = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]
print(names[pow(a, b, 7)])`
    },
    genInputs: () => ['3 2000', '1 100', '2 3', '7 9999', '10 10', '5 5', '4 1000', '6 999', '99 10000', '2 1'],
    solve: (inp) => {
      const [a, b] = inp.trim().split(/\s+/).map(Number);
      let r = 1;
      for (let i = 0; i < b; i++) r = (r * a) % 7;
      return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][r];
    }
  },
  {
    id: 'B2075',
    title: '幂的末尾',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '数论'],
    description: '求幂 $a^b$ 的最后 $3$ 位数字是多少？如果结果的末三位不足三位（例如末尾为 `005` 或 `025`），请用前导零补足 $3$ 位输出。',
    inputFormat: '一行两个正整数 $a, b$（$1 \\le a \\le 100$，$1 \\le b \\le 10^4$）。',
    outputFormat: '一行恰好 $3$ 位数字（不足三位前补 `0`）。',
    samples: [{ input: '7 2011', output: '743' }],
    hint: '每次乘法后对 $1000$ 取模即可，最后用 `printf("%03d\\n", res)` 自动补齐前导零。',
    solution: {
      approach: '循环乘 $a$ 并对 1000 取模，使用 `%03d` 输出三位数字。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int a, b, r = 1;
    cin >> a >> b;
    for (int i = 0; i < b; i++) r = (r * a) % 1000;
    printf("%03d\\n", r);
    return 0;
}`,
      python: `a, b = map(int, input().split())
print(f"{pow(a, b, 1000):03d}")`
    },
    genInputs: () => ['7 2011', '2 10', '10 3', '10 5', '5 1', '5 2', '3 100', '99 9999', '1 500', '20 15'],
    solve: (inp) => {
      const [a, b] = inp.trim().split(/\s+/).map(Number);
      let r = 1;
      for (let i = 0; i < b; i++) r = (r * a) % 1000;
      return String(r).padStart(3, '0');
    }
  }
];

module.exports = PROBLEMS_B2051_B2075;
