// Luogu Beginner Bank B2026 - B2050 (25 problems)

const PROBLEMS_B2026_B2050 = [
  {
    id: 'B2026',
    title: '计算浮点数相除的余',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '浮点数', 'Special Judge'],
    checker: 'float_tokens',
    eps: 1e-4,
    description: '计算两个双精度浮点数 $a$ 和 $b$ 相除的余数（$a, b$ 均为正数）。这里余数 $r$ 定义为：$a = k \\times b + r$，其中 $k$ 是整数且 $0 \\le r < b$。',
    inputFormat: '一行两个正实数 $a, b$，用空格隔开。',
    outputFormat: '一行一个实数，表示 $a$ 除以 $b$ 的余数（本题启用浮点误差判题，绝对或相对误差不超过 $10^{-4}$ 均视为正确）。',
    samples: [{ input: '73.263 0.9973', output: '0.4601' }],
    hint: '先求出整数商 `int k = (int)(a / b)`（或 `floor(a / b)`），再计算 `r = a - k * b`；或直接调用 `<cmath>` 中的 `fmod(a, b)`。',
    solution: {
      approach: '求整数商 `k = floor(a / b)`，余数为 `a - k * b`（或使用 `fmod(a, b)`）。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double a, b;
    cin >> a >> b;
    long long k = (long long)(a / b);
    cout << a - k * b << "\\n";
    return 0;
}`,
      python: `import math
a, b = map(float, input().split())
print(f"{math.fmod(a, b):.6g}")`
    },
    genInputs: () => ['73.263 0.9973', '10.5 3.0', '5.5 2.2', '100.25 7.5', '1.5 0.4', '9.9 3.3', '20.75 4.25', '3.14159 1.0', '50.123 6.7', '0.8 0.3'],
    solve: (inp) => {
      const [a, b] = inp.trim().split(/\s+/).map(Number);
      const k = Math.floor(a / b);
      return (a - k * b).toFixed(6);
    }
  },
  {
    id: 'B2027',
    title: '计算球的体积',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '几何'],
    description: '对于半径为 $r$ 的球，其体积计算公式为 $V = \\frac{4}{3}\\pi r^3$。本题取 $\\pi = 3.14$，现给定 $r$，请计算并输出球的体积。',
    inputFormat: '一行一个不超过 $100$ 的非负实数 $r$。',
    outputFormat: '一行一个实数，表示球的体积，保留小数点后 $5$ 位。',
    samples: [{ input: '1', output: '4.18667' }],
    hint: '注意 C/C++ 中应写成 `4.0 / 3.0 * 3.14 * r * r * r`，切勿写成 `4 / 3`（整数除法得 1）！',
    solution: {
      approach: '用 `double` 按公式 `4.0 / 3.0 * 3.14 * r * r * r` 计算并保留 5 位小数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double r;
    cin >> r;
    printf("%.5f\\n", 4.0 / 3.0 * 3.14 * r * r * r);
    return 0;
}`,
      python: `r = float(input())
print(f"{4.0 / 3.0 * 3.14 * r ** 3:.5f}")`
    },
    genInputs: () => ['1', '4', '0', '2.5', '10', '0.5', '3', '7.2', '50', '100'],
    solve: (inp) => {
      const r = Number(inp.trim());
      return ((4 / 3) * 3.14 * r * r * r).toFixed(5);
    }
  },
  {
    id: 'B2028',
    title: '反向输出一个三位数',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '字符'],
    description: '将一个三位正整数反向输出（例如输入 `358` 输出 `853`，输入 `100` 输出 `001`，保留前导零）。',
    inputFormat: '一行一个三位数（$100 \\le n \\le 999$）。',
    outputFormat: '一行三位数字字符，表示反向输出的结果。',
    samples: [{ input: '100', output: '001' }],
    hint: '以字符串或三个 `char` 形式读入并倒序输出，可自然保留 `100 -> 001` 的前导零。',
    solution: {
      approach: '读入 3 位字符串并反转输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    string s;
    cin >> s;
    reverse(s.begin(), s.end());
    cout << s << "\\n";
    return 0;
}`,
      python: `print(input().strip()[::-1])`
    },
    genInputs: () => ['100', '358', '123', '999', '500', '405', '780', '210', '649', '808'],
    solve: (inp) => inp.trim().split('').reverse().join('')
  },
  {
    id: 'B2029',
    title: '大象喝水',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '几何', '数学'],
    description: '一只大象口渴了，需要喝 $20$ 升（即 $20000$ 立方厘米）水才能解渴。现只有一个深 $h$ 厘米、底面半径为 $r$ 厘米的小圆桶（$\\pi$ 取 $3.14$）。请问大象至少要喝多少整桶水才能解渴？',
    inputFormat: '一行两个正整数 $h$ 和 $r$，用空格隔开（单位：厘米）。',
    outputFormat: '一行一个正整数，表示至少需要喝的整桶数（向上取整）。',
    samples: [{ input: '23 11', output: '3' }],
    hint: '一桶水的容积为 $V = 3.14 \\times r^2 \\times h$ 立方厘米，答案为 `ceil(20000.0 / V)`。',
    solution: {
      approach: '计算单桶体积并用 `ceil(20000.0 / v)` 向上取整。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double h, r;
    cin >> h >> r;
    double v = 3.14 * r * r * h;
    cout << (int)ceil(20000.0 / v) << "\\n";
    return 0;
}`,
      python: `import math
h, r = map(float, input().split())
print(math.ceil(20000.0 / (3.14 * r * r * h)))`
    },
    genInputs: () => ['23 11', '10 10', '20 20', '100 50', '5 5', '30 8', '15 12', '50 10', '12 7', '1 1'],
    solve: (inp) => {
      const [h, r] = inp.trim().split(/\s+/).map(Number);
      return String(Math.ceil(20000 / (3.14 * r * r * h)));
    }
  },
  {
    id: 'B2030',
    title: '计算线段长度',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '几何'],
    description: '已知平面上两个端点 $A(X_a, Y_a)$ 和 $B(X_b, Y_b)$ 的坐标，求线段 $AB$ 的长度。',
    inputFormat: '两行：第一行两个实数 $X_a, Y_a$，第二行两个实数 $X_b, Y_b$（所有坐标绝对值不超过 $10000$）。',
    outputFormat: '一行一个实数，表示线段 $AB$ 的长度，保留小数点后 $3$ 位。',
    samples: [{ input: '1 1\n2 2', output: '1.414' }],
    hint: '使用欧几里得距离公式 $\\sqrt{(X_a - X_b)^2 + (Y_a - Y_b)^2}$。',
    solution: {
      approach: '读入两点坐标，用 `hypot` 或 `sqrt` 计算距离并保留 3 位小数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double xa, ya, xb, yb;
    cin >> xa >> ya >> xb >> yb;
    printf("%.3f\\n", hypot(xa - xb, ya - yb));
    return 0;
}`,
      python: `import sys, math
xa, ya, xb, yb = map(float, sys.stdin.read().split())
print(f"{math.hypot(xa - xb, ya - yb):.3f}")`
    },
    genInputs: () => ['1 1\n2 2', '0 0\n3 4', '-1 -1\n2 3', '0 0\n0 0', '1.5 2.5\n4.5 6.5', '-100 200\n300 -100', '5 12\n0 0', '3.5 -2.5\n-1.5 9.5', '10 10\n10 25', '-500 -500\n500 500'],
    solve: (inp) => {
      const [xa, ya, xb, yb] = inp.trim().split(/\s+/).map(Number);
      return Math.hypot(xa - xb, ya - yb).toFixed(3);
    }
  },
  {
    id: 'B2031',
    title: '计算三角形面积',
    listId: 'list-2',
    difficulty: '普及−',
    tags: ['顺序结构', '几何'],
    description: '平面上有一个三角形，它的三个顶点坐标分别为 $(x_1, y_1), (x_2, y_2), (x_3, y_3)$，请计算并输出这个三角形的面积。',
    inputFormat: '一行六个实数 $x_1, y_1, x_2, y_2, x_3, y_3$，用空格隔开。',
    outputFormat: '一行一个实数，表示三角形面积，保留小数点后 $2$ 位。',
    samples: [{ input: '0 0 4 0 0 3', output: '6.00' }],
    hint: '既可以先求三条边长再用海伦公式，也可以直接使用向量叉积公式：$S = \\frac{1}{2}|(x_2 - x_1)(y_3 - y_1) - (x_3 - x_1)(y_2 - y_1)|$（精度更高且不易开方出错）。',
    solution: {
      approach: '使用向量叉积公式计算三角形面积并保留 2 位小数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double x1, y1, x2, y2, x3, y3;
    cin >> x1 >> y1 >> x2 >> y2 >> x3 >> y3;
    double area = fabs((x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1)) / 2.0;
    printf("%.2f\\n", area);
    return 0;
}`,
      python: `x1, y1, x2, y2, x3, y3 = map(float, input().split())
area = abs((x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1)) / 2.0
print(f"{area:.2f}")`
    },
    genInputs: () => [
      '0 0 4 0 0 3',
      '0 0 1 0 0 1',
      '-1 -1 2 -1 2 3',
      '1 2 4 6 7 2',
      '0 0 10 0 5 8',
      '1.5 1.5 5.5 1.5 3.5 5.5',
      '-10 -20 30 40 50 -10',
      '2 3 5 11 12 8',
      '0 0 100 0 0 100',
      '-5 2 3 8 9 -4'
    ],
    solve: (inp) => {
      const [x1, y1, x2, y2, x3, y3] = inp.trim().split(/\s+/).map(Number);
      return (Math.abs((x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1)) / 2).toFixed(2);
    }
  },
  {
    id: 'B2032',
    title: '等差数列末项计算',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '数学'],
    description: '给出一个等差数列的前两项 $a_1, a_2$，请计算并输出该等差数列的第 $n$ 项 $a_n$。',
    inputFormat: '一行三个整数 $a_1, a_2, n$（$-100 \\le a_1, a_2 \\le 100$，$1 \\le n \\le 1000$）。',
    outputFormat: '一行一个整数，表示第 $n$ 项的值。',
    samples: [{ input: '1 4 100', output: '298' }],
    hint: '公差 $d = a_2 - a_1$，通项公式 $a_n = a_1 + (n - 1) \\cdot d$。',
    solution: {
      approach: '代入等差数列通项公式直接计算。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a1, a2, n;
    cin >> a1 >> a2 >> n;
    cout << a1 + (n - 1) * (a2 - a1) << "\\n";
    return 0;
}`,
      python: `a1, a2, n = map(int, input().split())
print(a1 + (n - 1) * (a2 - a1))`
    },
    genInputs: () => ['1 4 100', '1 1 50', '10 5 10', '-10 -5 20', '0 3 1', '100 -100 1000', '-100 100 1000', '7 12 2', '5 8 15', '-3 -7 25'],
    solve: (inp) => {
      const [a1, a2, n] = inp.trim().split(/\s+/).map(Number);
      return String(a1 + (n - 1) * (a2 - a1));
    }
  },
  {
    id: 'B2033',
    title: 'A*B 问题',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '数学'],
    description: '输入两个正整数 $A$ 和 $B$，求 $A \\times B$ 的值。注意乘积的范围。',
    inputFormat: '一行两个正整数 $A, B$（$1 \\le A, B \\le 50000$）。',
    outputFormat: '一行一个整数，表示 $A \\times B$。',
    samples: [{ input: '3 4', output: '12' }],
    hint: '当 $A = B = 50000$ 时，$A \\times B = 2.5 \\times 10^9$，超过了 32 位有符号 `int` 的最大值（约 $2.14 \\times 10^9$），必须使用 `long long` 或 `unsigned int`。',
    solution: {
      approach: '使用 `long long` 读入并输出乘积。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b;
    cin >> a >> b;
    cout << a * b << "\\n";
    return 0;
}`,
      python: `a, b = map(int, input().split())
print(a * b)`
    },
    genInputs: () => ['3 4', '1 1', '100 200', '50000 50000', '46341 46341', '12345 45678', '49999 49999', '999 1001', '30000 40000', '2026 1000'],
    solve: (inp) => {
      const [a, b] = inp.trim().split(/\s+/).map(BigInt);
      return (a * b).toString();
    }
  },
  {
    id: 'B2034',
    title: '计算 2 的幂',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '位运算', '数学'],
    description: '给定非负整数 $n$，请计算 $2^n$ 的值。',
    inputFormat: '一行一个整数 $n$（$0 \\le n < 31$）。',
    outputFormat: '一行一个整数，表示 $2^n$。',
    samples: [{ input: '3', output: '8' }],
    hint: '使用左移位运算 `1LL << n` 既简洁又不会产生浮点误差。',
    solution: {
      approach: '输出 `1LL << n`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n;
    cin >> n;
    cout << (1LL << n) << "\\n";
    return 0;
}`,
      python: `print(1 << int(input()))`
    },
    genInputs: () => ['3', '0', '1', '2', '5', '10', '16', '20', '29', '30'],
    solve: (inp) => (1n << BigInt(inp.trim())).toString()
  },
  {
    id: 'B2035',
    title: '判断数正负',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构'],
    description: '给定一个整数 $N$，判断其正负。如果 $N > 0$，输出 `positive`；如果 $N = 0$，输出 `zero`；如果 $N < 0$，输出 `negative`。',
    inputFormat: '一行一个整数 $N$（$-10^9 \\le N \\le 10^9$）。',
    outputFormat: '输出 `positive`、`zero` 或 `negative`。',
    samples: [{ input: '1', output: 'positive' }],
    hint: '使用 `if / else if / else` 三分支判断。',
    solution: {
      approach: '比较 $N$ 与 $0$ 的大小关系。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long n;
    cin >> n;
    if (n > 0) cout << "positive\\n";
    else if (n == 0) cout << "zero\\n";
    else cout << "negative\\n";
    return 0;
}`,
      python: `n = int(input())
print("positive" if n > 0 else ("zero" if n == 0 else "negative"))`
    },
    genInputs: () => ['1', '0', '-1', '100', '-100', '1000000000', '-1000000000', '42', '-7', '99999'],
    solve: (inp) => {
      const n = Number(inp.trim());
      return n > 0 ? 'positive' : n === 0 ? 'zero' : 'negative';
    }
  },
  {
    id: 'B2036',
    title: '输出绝对值',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '浮点数'],
    description: '输入一个浮点数 $n$，输出它的绝对值，保留小数点后 $2$ 位。',
    inputFormat: '一行一个实数 $n$（$|n| \\le 10^4$）。',
    outputFormat: '一行一个非负实数，保留 $2$ 位小数。',
    samples: [{ input: '-3.14', output: '3.14' }],
    hint: '如果 `n < 0` 则取 `-n`，或使用 `fabs(n)`；注意避免输出 `-0.00`。',
    solution: {
      approach: '取 `fabs(n)` 并保留 2 位小数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double n;
    cin >> n;
    printf("%.2f\\n", fabs(n));
    return 0;
}`,
      python: `print(f"{abs(float(input())):.2f}")`
    },
    genInputs: () => ['-3.14', '3.14', '0', '-0.001', '-123.456', '99.995', '-10000', '0.5', '-0.5', '42'],
    solve: (inp) => Math.abs(Number(inp.trim())).toFixed(2)
  },
  {
    id: 'B2037',
    title: '奇偶数判断',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '佛大高频'],
    description: '给定一个整数 $n$，判断该数是奇数还是偶数。如果是奇数，输出 `odd`；如果是偶数，输出 `even`。',
    inputFormat: '一行一个整数 $n$（$-10^9 \\le n \\le 10^9$）。',
    outputFormat: '一行，`odd` 或 `even`。',
    samples: [{ input: '5', output: 'odd' }],
    hint: '注意负数取模：判断偶数应写 `n % 2 == 0`，而不是 `n % 2 == 1` 判断奇数。',
    solution: {
      approach: '检查 `n % 2 == 0` 即可同时兼容正负数与 0。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long n;
    cin >> n;
    cout << (n % 2 == 0 ? "even" : "odd") << "\\n";
    return 0;
}`,
      python: `print("even" if int(input()) % 2 == 0 else "odd")`
    },
    genInputs: () => ['5', '4', '0', '-1', '-2', '100', '-999', '1000000000', '-1000000001', '2026'],
    solve: (inp) => (BigInt(inp.trim()) % 2n === 0n ? 'even' : 'odd')
  },
  {
    id: 'B2038',
    title: '奇偶 ASCII 值判断',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '字符'],
    description: '任意输入一个可见字符，判断其 ASCII 码是否为奇数。若是，输出 `YES`，否则输出 `NO`。',
    inputFormat: '一行一个非空白字符。',
    outputFormat: '输出 `YES` 或 `NO`。',
    samples: [{ input: 'A', output: 'YES' }],
    hint: '`\'A\'` 的 ASCII 码为 65，是奇数，因此输出 `YES`。',
    solution: {
      approach: '读入字符后判断 `(int)c % 2 != 0`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    char c;
    cin >> c;
    cout << (((int)c % 2 != 0) ? "YES" : "NO") << "\\n";
    return 0;
}`,
      python: `print("YES" if ord(input().strip()[0]) % 2 == 1 else "NO")`
    },
    genInputs: () => ['A', 'B', 'a', 'b', '0', '1', '*', '#', 'Z', 'z'],
    solve: (inp) => (inp.trim().charCodeAt(0) % 2 === 1 ? 'YES' : 'NO')
  },
  {
    id: 'B2039',
    title: '整数大小比较',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构'],
    description: '输入两个整数 $x$ 和 $y$，比较它们的大小关系：若 $x > y$ 输出 `>`；若 $x = y$ 输出 `=`；若 $x < y$ 输出 `<`。',
    inputFormat: '一行两个整数 $x, y$（$0 \\le x \\le 2^{32}-1$，$-2^{31} \\le y \\le 2^{31}-1$）。',
    outputFormat: '一行一个字符：`>`、`=` 或 `<`。',
    samples: [{ input: '1000 100', output: '>' }],
    hint: '注意 $x$ 的范围可达 $2^{32} - 1$，超出 32 位有符号 `int` 上限，请使用 `long long` 读入！',
    solution: {
      approach: '使用 `long long` 读入 $x, y$ 并比较大小。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long x, y;
    cin >> x >> y;
    if (x > y) cout << ">\\n";
    else if (x == y) cout << "=\\n";
    else cout << "<\\n";
    return 0;
}`,
      python: `x, y = map(int, input().split())
print(">" if x > y else ("=" if x == y else "<"))`
    },
    genInputs: () => ['1000 100', '5 5', '-10 10', '4294967295 2147483647', '0 0', '0 -2147483648', '100 1000', '3000000000 -1', '2147483647 2147483647', '99 100'],
    solve: (inp) => {
      const [x, y] = inp.trim().split(/\s+/).map(BigInt);
      return x > y ? '>' : x === y ? '=' : '<';
    }
  },
  {
    id: 'B2040',
    title: '判断是否为两位数',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构'],
    description: '判断一个正整数是否是两位数（即大于等于 $10$ 且小于等于 $99$）。若是，输出 `1`；否则输出 `0`。',
    inputFormat: '一行一个正整数 $n$（$1 \\le n \\le 1000$）。',
    outputFormat: '一行，`1` 或 `0`。',
    samples: [{ input: '54', output: '1' }],
    hint: '使用逻辑与判断 `n >= 10 && n <= 99`。',
    solution: {
      approach: '判断 `n >= 10 && n <= 99`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n;
    cin >> n;
    cout << (n >= 10 && n <= 99 ? 1 : 0) << "\\n";
    return 0;
}`,
      python: `n = int(input())
print(1 if 10 <= n <= 99 else 0)`
    },
    genInputs: () => ['54', '9', '10', '99', '100', '1', '1000', '25', '88', '101'],
    solve: (inp) => {
      const n = Number(inp.trim());
      return n >= 10 && n <= 99 ? '1' : '0';
    }
  },
  {
    id: 'B2041',
    title: '收集瓶盖赢大奖',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构'],
    description: '某饮料公司开展兑奖活动：印有“幸运”字样的瓶盖收集满 $10$ 个，**或者**印有“鼓励”字样的瓶盖收集满 $20$ 个，即可兑换大奖。\n\n给出某人分别收集到的“幸运”瓶盖数 $a$ 和“鼓励”瓶盖数 $b$，判断是否能兑换大奖。若可以输出 `1`，否则输出 `0`。',
    inputFormat: '一行两个非负整数 $a, b$，用空格隔开。',
    outputFormat: '一行，`1` 或 `0`。',
    samples: [{ input: '11 19', output: '1' }],
    hint: '满足 `a >= 10 || b >= 20` 即可兑奖。',
    solution: {
      approach: '使用逻辑或 `a >= 10 || b >= 20` 判定。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int a, b;
    cin >> a >> b;
    cout << (a >= 10 || b >= 20 ? 1 : 0) << "\\n";
    return 0;
}`,
      python: `a, b = map(int, input().split())
print(1 if a >= 10 or b >= 20 else 0)`
    },
    genInputs: () => ['11 19', '9 19', '10 0', '0 20', '10 20', '0 0', '9 20', '10 19', '5 15', '100 100'],
    solve: (inp) => {
      const [a, b] = inp.trim().split(/\s+/).map(Number);
      return a >= 10 || b >= 20 ? '1' : '0';
    }
  },
  {
    id: 'B2042',
    title: '判断一个数能否同时被 3 和 5 整除',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '数学'],
    description: '判断一个整数 $n$ 能否同时被 $3$ 和 $5$ 整除。如果能，输出 `YES`；否则输出 `NO`。',
    inputFormat: '一行一个整数 $n$（$-10^6 < n < 10^6$）。',
    outputFormat: '输出 `YES` 或 `NO`。',
    samples: [{ input: '15', output: 'YES' }],
    hint: '同时被 3 和 5 整除等价于 `n % 15 == 0`。',
    solution: {
      approach: '检查 `n % 3 == 0 && n % 5 == 0`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n;
    cin >> n;
    cout << (n % 3 == 0 && n % 5 == 0 ? "YES" : "NO") << "\\n";
    return 0;
}`,
      python: `n = int(input())
print("YES" if n % 15 == 0 else "NO")`
    },
    genInputs: () => ['15', '30', '0', '-45', '9', '10', '14', '150000', '-15', '2025'],
    solve: (inp) => (Number(inp.trim()) % 15 === 0 ? 'YES' : 'NO')
  },
  {
    id: 'B2043',
    title: '判断能否被 3，5，7 整除',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '数学'],
    description: '给定一个整数 $x$，判断它能否被 $3, 5, 7$ 整除，并按以下规则输出：\n- 将能整除它的数（从 $3, 5, 7$ 中）按**从小到大**的顺序输出，中间用单个空格隔开；\n- 如果不能被其中任何一个数整除，则输出小写字母 `n`。',
    inputFormat: '一行一个整数 $x$（$-10^9 \\le x \\le 10^9$）。',
    outputFormat: '一行满足条件的除数列表或字符 `n`。',
    samples: [{ input: '105', output: '3 5 7' }],
    hint: '依次检查 `x % 3 == 0`、`x % 5 == 0`、`x % 7 == 0`，将满足的除数存入数组再按空格拼接输出，若数组为空输出 `n`。',
    solution: {
      approach: '依次检测 3、5、7 是否整除 $x$，收集后输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long x;
    cin >> x;
    vector<int> ans;
    for (int d : {3, 5, 7}) if (x % d == 0) ans.push_back(d);
    if (ans.empty()) cout << "n\\n";
    else {
        for (size_t i = 0; i < ans.size(); i++) cout << (i ? " " : "") << ans[i];
        cout << "\\n";
    }
    return 0;
}`,
      python: `x = int(input())
ans = [str(d) for d in (3, 5, 7) if x % d == 0]
print(" ".join(ans) if ans else "n")`
    },
    genInputs: () => ['105', '15', '21', '35', '9', '25', '49', '11', '0', '-210'],
    solve: (inp) => {
      const x = Number(inp.trim());
      const ans = [3, 5, 7].filter((d) => x % d === 0);
      return ans.length ? ans.join(' ') : 'n';
    }
  },
  {
    id: 'B2044',
    title: '有一门课不及格的学生',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构'],
    description: '给出一名学生的语文、数学、英语三科成绩（均为 $0 \\sim 100$ 的整数），判断该学生是否**恰好有一门课不及格**（成绩严格小于 $60$ 分）。若是输出 `1`，否则输出 `0`。',
    inputFormat: '一行三个整数，表示三科成绩。',
    outputFormat: '一行，`1` 或 `0`。',
    samples: [{ input: '59 60 61', output: '1' }],
    hint: '统计三科中 `< 60` 的门数 `cnt`，判断 `cnt == 1` 最不容易写错！',
    solution: {
      approach: '统计三科成绩中低于 60 分的科目数量，判断是否恰好等于 1。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int a, b, c;
    cin >> a >> b >> c;
    int cnt = (a < 60) + (b < 60) + (c < 60);
    cout << (cnt == 1 ? 1 : 0) << "\\n";
    return 0;
}`,
      python: `scores = list(map(int, input().split()))
print(1 if sum(s < 60 for s in scores) == 1 else 0)`
    },
    genInputs: () => ['59 60 61', '60 60 60', '50 50 70', '40 50 59', '100 100 0', '59 80 90', '90 59 90', '0 0 0', '60 59 59', '85 90 95'],
    solve: (inp) => {
      const cnt = inp.trim().split(/\s+/).map(Number).filter((x) => x < 60).length;
      return cnt === 1 ? '1' : '0';
    }
  },
  {
    id: 'B2045',
    title: '晶晶赴约会',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构'],
    description: '晶晶每周的星期一、星期三、星期五都必须上编程课，不能外出；其余时间（星期二、星期四、星期六、星期日）可以赴约。给出用数字 $1 \\sim 7$ 表示的星期几，判断晶晶当天能否赴约，能输出 `YES`，不能输出 `NO`。',
    inputFormat: '一行一个整数 $d$（$1 \\le d \\le 7$）。',
    outputFormat: '输出 `YES` 或 `NO`。',
    samples: [{ input: '2', output: 'YES' }],
    hint: '星期 1、3、5 输出 `NO`，其余输出 `YES`。',
    solution: {
      approach: '判断 `d == 1 || d == 3 || d == 5` 输出 `NO`，否则输出 `YES`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int d;
    cin >> d;
    cout << ((d == 1 || d == 3 || d == 5) ? "NO" : "YES") << "\\n";
    return 0;
}`,
      python: `d = int(input())
print("NO" if d in (1, 3, 5) else "YES")`
    },
    genInputs: () => ['2', '1', '3', '4', '5', '6', '7', '1', '6', '4'],
    solve: (inp) => ([1, 3, 5].includes(Number(inp.trim())) ? 'NO' : 'YES')
  },
  {
    id: 'B2046',
    title: '骑车与走路',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '数学'],
    description: '在校园里出行可以选择步行或骑车。骑车需要先花 $27$ 秒找车开锁，到达后再花 $23$ 秒停车锁车（共 $50$ 秒固定时间），骑行速度为 $3.0$ 米/秒；步行无需准备时间，速度为 $1.2$ 米/秒。\n\n给定需要行走的距离 $x$（单位：米），判断骑车快还是走路快：骑车快输出 `Bike`，走路快输出 `Walk`，一样快输出 `All`。',
    inputFormat: '一行一个正整数 $x$（$1 \\le x \\le 10^6$）。',
    outputFormat: '输出 `Bike`、`Walk` 或 `All`。',
    samples: [{ input: '120', output: 'Bike' }],
    hint: '解方程 $x / 1.2 = x / 3.0 + 50$ 可得临界点 $x = 100$ 米：大于 100 米骑车快，小于 100 米走路快，恰好 100 米一样快。',
    solution: {
      approach: '直接比较 `x / 3.0 + 50` 与 `x / 1.2`（或直接用整数临界点 100 比较避免浮点精度误差）。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double x;
    cin >> x;
    double tb = x / 3.0 + 50.0, tw = x / 1.2;
    if (fabs(tb - tw) < 1e-9) cout << "All\\n";
    else if (tb < tw) cout << "Bike\\n";
    else cout << "Walk\\n";
    return 0;
}`,
      python: `x = int(input())
if x > 100: print("Bike")
elif x < 100: print("Walk")
else: print("All")`
    },
    genInputs: () => ['120', '100', '1', '50', '99', '101', '200', '500', '1000', '10000'],
    solve: (inp) => {
      const x = Number(inp.trim());
      return x > 100 ? 'Bike' : x < 100 ? 'Walk' : 'All';
    }
  },
  {
    id: 'B2047',
    title: '分段函数',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '浮点数'],
    description: '编写程序计算如下分段函数 $y = f(x)$ 的值：\n- 当 $0 \\le x < 5$ 时，$y = -x + 2.5$；\n- 当 $5 \\le x < 10$ 时，$y = 2 - 1.5(x - 3)(x - 3)$；\n- 当 $10 \\le x < 20$ 时，$y = x / 2 - 1.5$。',
    inputFormat: '一行一个实数 $x$（$0 \\le x < 20$）。',
    outputFormat: '一行一个实数 $y$，保留小数点后 $3$ 位。',
    samples: [{ input: '1.0', output: '1.500' }],
    hint: '按三个左闭右开区间分别计算即可，注意使用双精度浮点数。',
    solution: {
      approach: '根据 $x$ 所属区间套用对应公式，保留 3 位小数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double x, y;
    cin >> x;
    if (x < 5) y = -x + 2.5;
    else if (x < 10) y = 2.0 - 1.5 * (x - 3.0) * (x - 3.0);
    else y = x / 2.0 - 1.5;
    printf("%.3f\\n", y);
    return 0;
}`,
      python: `x = float(input())
if x < 5: y = -x + 2.5
elif x < 10: y = 2.0 - 1.5 * (x - 3.0) ** 2
else: y = x / 2.0 - 1.5
print(f"{y:.3f}")`
    },
    genInputs: () => ['1.0', '0', '4.9', '5', '7.5', '9.99', '10', '15.5', '19.9', '3.25'],
    solve: (inp) => {
      const x = Number(inp.trim());
      let y;
      if (x < 5) y = -x + 2.5;
      else if (x < 10) y = 2 - 1.5 * (x - 3) * (x - 3);
      else y = x / 2 - 1.5;
      return y.toFixed(3);
    }
  },
  {
    id: 'B2048',
    title: '计算邮资',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '数学'],
    description: '根据邮件重量和是否加急计算邮费：\n- 重量在 $1000$ 克以内（含 $1000$ 克），基本费 $8$ 元；\n- 超过 $1000$ 克的部分，每 $500$ 克加收超重费 $4$ 元，不足 $500$ 克部分按 $500$ 克计算；\n- 如果用户选择加急（字符 `y`），多收 $5$ 元；不加急（字符 `n`）不加收。',
    inputFormat: '一行包含一个正整数 $w$（重量，单位克）和一个字符 `y` 或 `n`，用空格隔开。',
    outputFormat: '一行一个整数，表示邮费总额。',
    samples: [{ input: '1200 y', output: '17' }],
    hint: '超重段数向上取整可写为 `(w - 1000 + 499) / 500`。',
    solution: {
      approach: '基础费 8 元 + 超重段数 × 4 + 加急费 5 元。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int w; char c;
    cin >> w >> c;
    int ans = 8;
    if (w > 1000) ans += ((w - 1000 + 499) / 500) * 4;
    if (c == 'y') ans += 5;
    cout << ans << "\\n";
    return 0;
}`,
      python: `w, c = input().split()
w = int(w)
ans = 8 + (((w - 1000 + 499) // 500) * 4 if w > 1000 else 0) + (5 if c == 'y' else 0)
print(ans)`
    },
    genInputs: () => ['1200 y', '1000 n', '1000 y', '1001 n', '1500 n', '1501 y', '500 n', '2500 y', '3000 n', '5000 y'],
    solve: (inp) => {
      const [ws, c] = inp.trim().split(/\s+/);
      const w = Number(ws);
      let ans = 8;
      if (w > 1000) ans += Math.ceil((w - 1000) / 500) * 4;
      if (c === 'y') ans += 5;
      return String(ans);
    }
  },
  {
    id: 'B2049',
    title: '最大数输出',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '佛大高频'],
    description: '输入三个整数 $a, b, c$，输出其中最大的数。',
    inputFormat: '一行三个整数 $a, b, c$，用空格隔开（均在 32 位整数范围内）。',
    outputFormat: '一行一个整数，表示最大值。',
    samples: [{ input: '10 20 56', output: '56' }],
    hint: '可使用 `max({a, b, c})` 或两步 `if` 比较。',
    solution: {
      approach: '输出三者最大值。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b, c;
    cin >> a >> b >> c;
    cout << max({a, b, c}) << "\\n";
    return 0;
}`,
      python: `print(max(map(int, input().split())))`
    },
    genInputs: () => ['10 20 56', '5 5 5', '-1 -2 -3', '100 50 75', '0 -10 10', '2147483647 0 -2147483648', '7 9 8', '3 2 1', '-100 -50 -200', '42 42 41'],
    solve: (inp) => String(Math.max(...inp.trim().split(/\s+/).map(Number)))
  },
  {
    id: 'B2050',
    title: '三角形判断',
    listId: 'list-3',
    difficulty: '入门',
    tags: ['分支结构', '几何'],
    description: '给定三条正整数线段的长度 $a, b, c$，判断这三条线段能否构成一个三角形。如果可以输出 `1`，否则输出 `0`。',
    inputFormat: '一行三个正整数 $a, b, c$（$1 \\le a, b, c \\le 10^4$）。',
    outputFormat: '一行，`1` 或 `0`。',
    samples: [{ input: '1 2 2', output: '1' }],
    hint: '构成三角形的充要条件是任意两边之和严格大于第三边：`a + b > c && a + c > b && b + c > a`。',
    solution: {
      approach: '校验三条三角形不等式是否同时成立。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b, c;
    cin >> a >> b >> c;
    cout << (a + b > c && a + c > b && b + c > a ? 1 : 0) << "\\n";
    return 0;
}`,
      python: `a, b, c = sorted(map(int, input().split()))
print(1 if a + b > c else 0)`
    },
    genInputs: () => ['1 2 2', '1 2 3', '3 4 5', '10 1 1', '5 5 5', '2 3 6', '100 100 199', '100 100 200', '7 8 9', '1 1 2'],
    solve: (inp) => {
      const [a, b, c] = inp.trim().split(/\s+/).map(Number).sort((x, y) => x - y);
      return a + b > c ? '1' : '0';
    }
  }
];

module.exports = PROBLEMS_B2026_B2050;
