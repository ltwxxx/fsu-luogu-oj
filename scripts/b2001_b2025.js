// Luogu Beginner Bank B2001 - B2025 (25 problems)

const PROBLEMS_B2001_B2025 = [
  {
    id: 'B2001',
    title: '入门测试题目',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '语言入门'],
    description: '给定两个整数 $a$ 和 $b$，请计算并输出它们的和 $a + b$。',
    inputFormat: '一行两个整数 $a, b$，用空格隔开（$-10^{18} \\le a, b \\le 10^{18}$）。',
    outputFormat: '一行一个整数，表示 $a + b$。',
    samples: [
      { input: '1 2', output: '3' },
      { input: '10230 21312', output: '31542' }
    ],
    hint: '注意数据范围可能达到 $10^{18}$，请使用 64 位整数类型（C++ 中的 `long long`）。',
    solution: {
      approach: '使用 `long long` 读入两个整数并输出它们的和。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b;
    cin >> a >> b;
    cout << a + b << "\\n";
    return 0;
}`,
      python: `a, b = map(int, input().split())
print(a + b)`
    },
    genInputs: () => ['1 2', '10230 21312', '0 0', '-100 100', '999999999 1', '1000000000000 2000000000000', '-500000000000 300000000000', '1234567890123 9876543210987', '2147483647 2147483647', '-1000000000000000000 1000000000000000000'],
    solve: (inp) => {
      const [a, b] = inp.trim().split(/\s+/).map(BigInt);
      return (a + b).toString();
    }
  },
  {
    id: 'B2002',
    title: 'Hello,World!',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '语言入门'],
    description: '编写一个能够输出 `Hello,World!` 的程序。注意逗号后面**没有空格**。',
    inputFormat: '无输入。',
    outputFormat: '输出一行字符串 `Hello,World!`。',
    samples: [{ input: '', output: 'Hello,World!' }],
    hint: '使用英文逗号与英文感叹号，且逗号后紧跟大写字母 `W`，不要多打空格。',
    solution: {
      approach: '直接向标准输出打印 `Hello,World!`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    cout << "Hello,World!\\n";
    return 0;
}`,
      python: `print("Hello,World!")`
    },
    genInputs: () => Array.from({ length: 10 }, () => ''),
    solve: () => 'Hello,World!'
  },
  {
    id: 'B2003',
    title: '输出第二个整数',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '语言入门'],
    description: '输入三个整数，将第二个输入的整数原样输出。',
    inputFormat: '一行三个整数，用空格隔开（均在 32 位有符号整数范围内）。',
    outputFormat: '一行一个整数，即输入的第二个整数。',
    samples: [{ input: '123 456 789', output: '456' }],
    hint: '按顺序读入三个变量 `a, b, c`，仅输出 `b`。',
    solution: {
      approach: '读入三个整数，输出第二个。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b, c;
    cin >> a >> b >> c;
    cout << b << "\\n";
    return 0;
}`,
      python: `a, b, c = input().split()
print(b)`
    },
    genInputs: () => ['123 456 789', '0 -1 2', '100 200 300', '-999 0 999', '1 1 2', '2147483647 -2147483648 0', '42 2026 99', '7 8 9', '-5 -6 -7', '11 22 33'],
    solve: (inp) => inp.trim().split(/\s+/)[1]
  },
  {
    id: 'B2004',
    title: '对齐输出',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '格式化输出'],
    description: '读入三个整数，按**每个整数占 $8$ 个字符宽度、右对齐**的格式输出它们，相邻两个数之间用一个空格隔开。',
    inputFormat: '一行三个整数，用空格隔开（均在 32 位整数范围内）。',
    outputFormat: '一行三个整数，每个整数占 $8$ 字符宽度右对齐，彼此之间以单个空格分隔。',
    samples: [{ input: '123456789 0 -1', output: '123456789        0       -1' }],
    hint: 'C/C++ 中可使用 `printf("%8d %8d %8d\\n", a, b, c)` 或 `setw(8)`；当数字长度超过 8 位时按实际宽度输出。',
    solution: {
      approach: '使用格式化输出指定 8 字符右对齐宽度。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b, c;
    cin >> a >> b >> c;
    printf("%8lld %8lld %8lld\\n", a, b, c);
    return 0;
}`,
      python: `a, b, c = map(int, input().split())
print(f"{a:8d} {b:8d} {c:8d}")`
    },
    genInputs: () => ['123456789 0 -1', '1 2 3', '-10 20 -300', '12345678 87654321 0', '0 0 0', '999999999 -999999999 42', '12 345 6789', '-1 -22 -333', '2026 3 28', '100000 1000000 10000000'],
    solve: (inp) => inp.trim().split(/\s+/).map((x) => x.padStart(8, ' ')).join(' ')
  },
  {
    id: 'B2005',
    title: '字符三角形',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '字符'],
    description: '给定一个字符 $c$，用它构造一个底边长为 $5$ 个字符、高为 $3$ 个字符的等腰字符三角形。',
    inputFormat: '一行一个可见字符 $c$。',
    outputFormat: '共 $3$ 行，第 1 行前 2 个空格接 1 个 $c$；第 2 行前 1 个空格接 3 个 $c$；第 3 行 5 个 $c$。',
    samples: [{ input: '*', output: '  *\n ***\n*****' }],
    hint: '注意每一行左侧的空格个数依次为 2、1、0。',
    solution: {
      approach: '读入字符后按三行格式输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    char c;
    cin >> c;
    cout << "  " << c << "\\n";
    cout << " " << c << c << c << "\\n";
    cout << c << c << c << c << c << "\\n";
    return 0;
}`,
      python: `c = input().strip()[0]
print(f"  {c}\\n {c*3}\\n{c*5}")`
    },
    genInputs: () => ['*', '#', '@', 'A', '+', '0', '$', '&', 'Z', '='],
    solve: (inp) => {
      const c = inp.trim()[0];
      return `  ${c}\n ${c.repeat(3)}\n${c.repeat(5)}`;
    }
  },
  {
    id: 'B2006',
    title: '地球人口承载力估计',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '数学'],
    description: '假设地球上的现有资源加上新生资源可供 $x$ 亿人生活 $a$ 年，或者供 $y$ 亿人生活 $b$ 年（其中 $x > y$ 且 $a < b$，且资源以恒定速度再生，人均年消耗相同）。为了使地球资源能够持续再生并实现可持续发展，地球最多可以养活多少亿人？',
    inputFormat: '一行四个正整数 $x, a, y, b$（$a < b, x > y, ax < by$，各数不超过 $10^4$）。',
    outputFormat: '一行一个实数，表示最多可养活的人口数（单位：亿），保留 $2$ 位小数。',
    samples: [{ input: '110 90 90 210', output: '75.00' }],
    hint: '经典的“牛吃草问题”：每年新生资源量 $z = \\frac{by - ax}{b - a}$，只要人口不超过 $z$ 亿，每年消耗就不超过当年新生量。',
    solution: {
      approach: '利用公式 $z = \\frac{y \\cdot b - x \\cdot a}{b - a}$ 直接用双精度浮点计算并保留两位小数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double x, a, y, b;
    cin >> x >> a >> y >> b;
    cout << fixed << setprecision(2) << (y * b - x * a) / (b - a) << "\\n";
    return 0;
}`,
      python: `x, a, y, b = map(float, input().split())
print(f"{(y * b - x * a) / (b - a):.2f}")`
    },
    genInputs: () => ['110 90 90 210', '100 10 80 20', '200 5 100 15', '50 4 30 10', '120 30 100 50', '500 20 300 60', '80 12 60 30', '150 8 110 20', '90 10 70 25', '300 40 200 100'],
    solve: (inp) => {
      const [x, a, y, b] = inp.trim().split(/\s+/).map(Number);
      return ((y * b - x * a) / (b - a)).toFixed(2);
    }
  },
  {
    id: 'B2007',
    title: 'A + B 问题',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '数学'],
    description: '给定两个在 32 位整数范围内的整数 $A$ 和 $B$，计算并输出 $A + B$ 的值。',
    inputFormat: '一行两个整数 $A, B$，用空格隔开（$-10^9 \\le A, B \\le 10^9$）。',
    outputFormat: '一行一个整数，表示 $A + B$。',
    samples: [{ input: '1 2', output: '3' }],
    hint: '注意防止相加结果超出 `int` 范围，建议使用 `long long`。',
    solution: {
      approach: '读入两个整数并输出其和。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b;
    cin >> a >> b;
    cout << a + b << "\\n";
    return 0;
}`,
      python: `a, b = map(int, input().split())
print(a + b)`
    },
    genInputs: () => ['1 2', '10 20', '-5 8', '0 0', '-100 -200', '1000000000 1000000000', '-1000000000 999999999', '12345 54321', '2026 300', '-987654321 -123456789'],
    solve: (inp) => {
      const [a, b] = inp.trim().split(/\s+/).map(BigInt);
      return (a + b).toString();
    }
  },
  {
    id: 'B2008',
    title: '计算 (a+b)×c 的值',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '数学'],
    description: '给定三个整数 $a, b, c$，请计算表达式 $(a + b) \\times c$ 的值。',
    inputFormat: '一行三个整数 $a, b, c$，用空格隔开（$-10^4 < a, b, c < 10^4$）。',
    outputFormat: '一行一个整数，表示 $(a + b) \\times c$ 的值。',
    samples: [{ input: '2 3 5', output: '25' }],
    hint: '注意乘法的优先级高于加法，必须加上括号 `(a + b) * c`。',
    solution: {
      approach: '读入三个整数后按括号表达式计算输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b, c;
    cin >> a >> b >> c;
    cout << (a + b) * c << "\\n";
    return 0;
}`,
      python: `a, b, c = map(int, input().split())
print((a + b) * c)`
    },
    genInputs: () => ['2 3 5', '0 0 10', '-2 5 4', '100 200 300', '-100 -200 -3', '9999 9999 9999', '-9999 9999 1234', '1 2 0', '15 -20 6', '500 500 -2'],
    solve: (inp) => {
      const [a, b, c] = inp.trim().split(/\s+/).map(BigInt);
      return ((a + b) * c).toString();
    }
  },
  {
    id: 'B2009',
    title: '计算 (a+b)/c 的值',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '数学'],
    description: '给定三个整数 $a, b, c$（$c \\ne 0$），请计算表达式 $(a + b) / c$ 的**整除**结果（向零取整）。',
    inputFormat: '一行三个整数 $a, b, c$，用空格隔开（$-10^4 < a, b, c < 10^4, c \\ne 0$）。',
    outputFormat: '一行一个整数，表示整除结果。',
    samples: [{ input: '1 1 3', output: '0' }],
    hint: 'C/C++ 的整数除法 `/` 默认向零取整；Python 中可使用 `int((a + b) / c)` 来保持与 C/C++ 一致的向零取整语义。',
    solution: {
      approach: '计算 `(a + b) / c` 的向零整除商。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b, c;
    cin >> a >> b >> c;
    cout << (a + b) / c << "\\n";
    return 0;
}`,
      python: `a, b, c = map(int, input().split())
print(int((a + b) / c))`
    },
    genInputs: () => ['1 1 3', '10 5 3', '-7 0 2', '9 1 5', '0 0 7', '-10 -5 4', '100 200 -7', '9999 9999 3', '-9999 1 -10', '8 7 4'],
    solve: (inp) => {
      const [a, b, c] = inp.trim().split(/\s+/).map(BigInt);
      return ((a + b) / c).toString();
    }
  },
  {
    id: 'B2010',
    title: '带余除法',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '数学'],
    description: '给定被除数 $a$ 和除数 $b$（均为正整数），求整数商和余数。',
    inputFormat: '一行两个正整数 $a, b$，用空格隔开（$1 \\le a, b \\le 10^9$）。',
    outputFormat: '一行两个整数，依次为整数商和余数，用空格隔开。',
    samples: [{ input: '10 3', output: '3 1' }],
    hint: '商为 `a / b`，余数为 `a % b`。',
    solution: {
      approach: '分别输出整除商和取模余数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b;
    cin >> a >> b;
    cout << a / b << " " << a % b << "\\n";
    return 0;
}`,
      python: `a, b = map(int, input().split())
print(a // b, a % b)`
    },
    genInputs: () => ['10 3', '15 5', '7 10', '1 1', '100 9', '12345 67', '1000000000 3', '999999999 1000', '50 7', '2026 12'],
    solve: (inp) => {
      const [a, b] = inp.trim().split(/\s+/).map(BigInt);
      return `${a / b} ${a % b}`;
    }
  },
  {
    id: 'B2011',
    title: '计算分数的浮点数值',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '浮点数'],
    description: '输入两个整数 $a$ 和 $b$（$b \\ne 0$），分别作为分子和分母，计算分数 $\\frac{a}{b}$ 的双精度浮点数值，保留小数点后 $9$ 位。',
    inputFormat: '一行两个整数 $a, b$（$b \\ne 0$）。',
    outputFormat: '一行一个实数，保留 $9$ 位小数。',
    samples: [{ input: '5 7', output: '0.714285714' }],
    hint: 'C/C++ 中务必先转为 `double` 再相除（`(double)a / b`），否则会执行整数除法。',
    solution: {
      approach: '强制转为 `double` 计算商，保留 9 位小数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double a, b;
    cin >> a >> b;
    cout << fixed << setprecision(9) << a / b << "\\n";
    return 0;
}`,
      python: `a, b = map(float, input().split())
print(f"{a / b:.9f}")`
    },
    genInputs: () => ['5 7', '1 2', '1 3', '22 7', '10 4', '-5 8', '0 5', '355 113', '100 3', '7 11'],
    solve: (inp) => {
      const [a, b] = inp.trim().split(/\s+/).map(Number);
      return (a / b).toFixed(9);
    }
  },
  {
    id: 'B2012',
    title: '甲流疫情死亡率',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '浮点数'],
    description: '输入某地区甲流确诊数 $a$ 和死亡数 $b$，请计算该地区的甲流死亡率（即 $\\frac{b}{a} \\times 100\\%$），以百分数形式输出，保留小数点后 $3$ 位。',
    inputFormat: '输入两个整数 $a$（确诊数）和 $b$（死亡数），可以在同一行或分两行给出（$0 \\le b \\le a \\le 10^7, a > 0$）。',
    outputFormat: '一行一个百分数，精确到小数点后 $3$ 位，末尾带 `%`。',
    samples: [{ input: '10433 60', output: '0.575%' }],
    hint: 'C/C++ 使用 `printf("%.3f%%\\n", 100.0 * b / a)`（注意两个百分号 `%%` 才能输出一个 `%`）。',
    solution: {
      approach: '计算 `100.0 * b / a` 并保留 3 位小数，末尾拼接 `%`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double a, b;
    cin >> a >> b;
    printf("%.3f%%\\n", 100.0 * b / a);
    return 0;
}`,
      python: `import sys
a, b = map(float, sys.stdin.read().split())
print(f"{100.0 * b / a:.3f}%")`
    },
    genInputs: () => ['10433 60', '100\n5', '1000 0', '500 500', '300 1', '12345 678', '50000 123', '80 25', '1000000 7', '200 3'],
    solve: (inp) => {
      const [a, b] = inp.trim().split(/\s+/).map(Number);
      return `${((100 * b) / a).toFixed(3)}%`;
    }
  },
  {
    id: 'B2013',
    title: '温度表达转化',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '浮点数'],
    description: '利用公式 $C = 5 \\times (F - 32) / 9$，输入华氏温度 $F$，计算并输出对应的摄氏温度 $C$，精确到小数点后 $5$ 位。',
    inputFormat: '一行一个实数 $F$（$F \\ge -459.67$）。',
    outputFormat: '一行一个实数 $C$，保留小数点后 $5$ 位。',
    samples: [{ input: '41', output: '5.00000' }],
    hint: '请使用 `double` 并用 `5.0 * (F - 32.0) / 9.0` 避免整数截断。',
    solution: {
      approach: '按公式用双精度浮点计算并保留 5 位小数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double f;
    cin >> f;
    cout << fixed << setprecision(5) << 5.0 * (f - 32.0) / 9.0 << "\\n";
    return 0;
}`,
      python: `f = float(input())
print(f"{5.0 * (f - 32.0) / 9.0:.5f}")`
    },
    genInputs: () => ['41', '32', '212', '98.6', '-40', '0', '100', '77.5', '-459.67', '500.25'],
    solve: (inp) => ((5 * (Number(inp.trim()) - 32)) / 9).toFixed(5)
  },
  {
    id: 'B2014',
    title: '与圆相关的计算',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '几何', '佛大高频'],
    description: '给出圆的半径 $r$，请依次计算并输出圆的直径、周长和面积。本题规定圆周率取 $\\pi = 3.14159$。',
    inputFormat: '一行一个实数 $r$（$0 < r \\le 10000$）。',
    outputFormat: '一行三个实数，依次为直径、周长和面积，用单个空格隔开，每个数保留小数点后 $4$ 位。',
    samples: [{ input: '3.0', output: '6.0000 18.8495 28.2743' }],
    hint: '务必使用题目规定的 $\\pi = 3.14159$，直径 $= 2r$，周长 $= 2\\pi r$，面积 $= \\pi r^2$。',
    solution: {
      approach: '令 `pi = 3.14159`，使用 `double` 计算并保留 4 位小数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    const double pi = 3.14159;
    double r;
    cin >> r;
    printf("%.4f %.4f %.4f\\n", 2 * r, 2 * pi * r, pi * r * r);
    return 0;
}`,
      python: `pi = 3.14159
r = float(input())
print(f"{2*r:.4f} {2*pi*r:.4f} {pi*r*r:.4f}")`
    },
    genInputs: () => ['3.0', '1', '2.5', '10', '0.5', '7.2', '15', '100', '123.45', '500'],
    solve: (inp) => {
      const pi = 3.14159;
      const r = Number(inp.trim());
      return `${(2 * r).toFixed(4)} ${(2 * pi * r).toFixed(4)} ${(pi * r * r).toFixed(4)}`;
    }
  },
  {
    id: 'B2015',
    title: '计算并联电阻的阻值',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '浮点数'],
    description: '对于阻值分别为 $r_1$ 和 $r_2$ 的两个电阻，其并联后的等效阻值满足公式：\n$$R = \\frac{1}{\\frac{1}{r_1} + \\frac{1}{r_2}}$$\n输入 $r_1$ 和 $r_2$，计算并联后的阻值。',
    inputFormat: '一行两个正实数 $r_1, r_2$，用空格隔开。',
    outputFormat: '一行一个实数，表示并联后的阻值，保留小数点后 $2$ 位。',
    samples: [{ input: '1 2', output: '0.67' }],
    hint: '等价于 `r1 * r2 / (r1 + r2)`，用 `double` 计算并保留 2 位小数。',
    solution: {
      approach: '读入两个浮点数，计算 `1.0 / (1.0 / r1 + 1.0 / r2)` 保留 2 位小数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double r1, r2;
    cin >> r1 >> r2;
    printf("%.2f\\n", 1.0 / (1.0 / r1 + 1.0 / r2));
    return 0;
}`,
      python: `r1, r2 = map(float, input().split())
print(f"{1.0 / (1.0 / r1 + 1.0 / r2):.2f}")`
    },
    genInputs: () => ['1 2', '2 2', '10 10', '3 6', '100 50', '1.5 2.5', '4 12', '7.5 15', '1000 1', '8 8'],
    solve: (inp) => {
      const [r1, r2] = inp.trim().split(/\s+/).map(Number);
      return (1 / (1 / r1 + 1 / r2)).toFixed(2);
    }
  },
  {
    id: 'B2016',
    title: '浮点数向零舍入',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '类型转换'],
    description: '输入一个浮点数 $x$，请将其向零舍入到整数并输出。向零舍入指：正数向下取整，负数向上取整（即直接截去小数部分）。',
    inputFormat: '一行一个实数 $x$（$|x| \\le 10^{15}$）。',
    outputFormat: '一行一个整数，表示向零舍入的结果。',
    samples: [{ input: '2.3', output: '2' }],
    hint: 'C/C++ 将 `double` 强制转换为 `long long` 即为向零截断；注意不要用 `floor`，因为 `floor(-2.3) = -3` 不是向零舍入。',
    solution: {
      approach: '将浮点数直接向零截断为 64 位整数（C++ `(long long)x` / Python `int(x)`）。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double x;
    cin >> x;
    cout << (long long)x << "\\n";
    return 0;
}`,
      python: `print(int(float(input())))`
    },
    genInputs: () => ['2.3', '-2.3', '0.99', '-0.99', '0.0', '100.0', '-100.5', '123456789012.78', '-9876543210.9', '7.9999'],
    solve: (inp) => String(Math.trunc(Number(inp.trim())) === 0 ? 0 : Math.trunc(Number(inp.trim())))
  },
  {
    id: 'B2017',
    title: '打印 ASCII 码',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '字符'],
    description: '输入一个除空格以外的可见字符，输出它对应的 ASCII 码值。',
    inputFormat: '一行一个非空白可见字符。',
    outputFormat: '一行一个整数，表示该字符的 ASCII 码。',
    samples: [{ input: 'A', output: '65' }],
    hint: 'C++ 中输出 `(int)c` 即可打印字符的 ASCII 码；Python 中使用 `ord(c)`。',
    solution: {
      approach: '读入字符后转换为整数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    char c;
    cin >> c;
    cout << (int)c << "\\n";
    return 0;
}`,
      python: `print(ord(input().strip()[0]))`
    },
    genInputs: () => ['A', 'a', '0', '9', 'Z', 'z', '!', '*', '~', '@'],
    solve: (inp) => String(inp.trim().charCodeAt(0))
  },
  {
    id: 'B2018',
    title: '打印字符',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '字符'],
    description: '输入一个整数，即某个可见字符的 ASCII 码，输出对应的字符。',
    inputFormat: '一行一个整数 $n$（$33 \\le n \\le 126$）。',
    outputFormat: '一行一个字符，表示对应的 ASCII 字符。',
    samples: [{ input: '65', output: 'A' }],
    hint: 'C++ 中输出 `(char)n`；Python 中使用 `chr(n)`。',
    solution: {
      approach: '读入整数后转为字符输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n;
    cin >> n;
    cout << (char)n << "\\n";
    return 0;
}`,
      python: `print(chr(int(input())))`
    },
    genInputs: () => ['65', '97', '48', '57', '90', '122', '33', '42', '64', '126'],
    solve: (inp) => String.fromCharCode(Number(inp.trim()))
  },
  {
    id: 'B2019',
    title: '整型与布尔型的转换',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '类型转换'],
    description: '将一个整型变量的值赋给一个布尔型变量，再将这个布尔型变量的值赋给一个整型变量，请输出最终得到的整数值。',
    inputFormat: '一行一个整数 $n$（$-10^9 \\le n \\le 10^9$）。',
    outputFormat: '一行一个整数（`0` 或 `1`）。',
    samples: [{ input: '3', output: '1' }],
    hint: '在 C/C++ 中，非零整数转为 `bool` 后都是 `true`（即 `1`），只有 `0` 转为 `false`（即 `0`）。',
    solution: {
      approach: '若输入为 0 输出 0，否则输出 1。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int a;
    cin >> a;
    bool b = a;
    int c = b;
    cout << c << "\\n";
    return 0;
}`,
      python: `print(int(bool(int(input()))))`
    },
    genInputs: () => ['3', '0', '-1', '1', '100', '-999999', '42', '2147483647', '-2147483648', '0'],
    solve: (inp) => (Number(inp.trim()) === 0 ? '0' : '1')
  },
  {
    id: 'B2020',
    title: '分糖果',
    listId: 'list-1',
    difficulty: '入门',
    tags: ['顺序结构', '模拟'],
    description: '有 5 名小朋友按 1、2、3、4、5 的顺序围成一圈坐着（1 号与 5 号相邻）。游戏开始时每人手里有若干糖果。从 1 号到 5 号依次进行如下操作：\n\n当前小朋友将手里的糖果**均分成三份**，如果有多余的（不能整除 3）则立刻自己吃掉；接着自己留下一份，其余两份分别分给左右相邻的两位小朋友。\n\n请问一轮游戏（1 号至 5 号各分一次）结束后，每人手里各有几颗糖果？这一轮过程中大家一共吃掉了多少颗糖果？',
    inputFormat: '一行 $5$ 个正整数，依次表示游戏开始时 1 到 5 号小朋友手里的糖果数。',
    outputFormat: '第一行 $5$ 个整数，表示一轮结束后 1 到 5 号小朋友手里的糖果数，用空格隔开。\n第二行一个整数，表示一轮中被吃掉的糖果总数。',
    samples: [{ input: '8 9 10 11 12', output: '11 7 9 11 6\n6' }],
    hint: '注意是按 1 → 2 → 3 → 4 → 5 的顺序**依次**操作，轮到后一位小朋友时，他手里的糖果已经包含了前面相邻小朋友刚分给他的那一份！',
    solution: {
      approach: '用长度为 5 的数组依次模拟 0~4 号小朋友的整除 3 与取模操作，累加吃掉的余数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int a[5], eaten = 0;
    for (int i = 0; i < 5; i++) cin >> a[i];
    for (int i = 0; i < 5; i++) {
        eaten += a[i] % 3;
        int share = a[i] / 3;
        a[i] = share;
        a[(i + 4) % 5] += share;
        a[(i + 1) % 5] += share;
    }
    for (int i = 0; i < 5; i++) cout << a[i] << (i == 4 ? '\\n' : ' ');
    cout << eaten << "\\n";
    return 0;
}`,
      python: `a = list(map(int, input().split()))
eaten = 0
for i in range(5):
    eaten += a[i] % 3
    share = a[i] // 3
    a[i] = share
    a[(i - 1) % 5] += share
    a[(i + 1) % 5] += share
print(*a)
print(eaten)`
    },
    genInputs: () => [
      '8 9 10 11 12',
      '3 3 3 3 3',
      '1 1 1 1 1',
      '10 20 30 40 50',
      '5 7 9 11 13',
      '100 200 300 400 500',
      '2 4 6 8 10',
      '99 88 77 66 55',
      '15 15 15 15 15',
      '1000 2000 3000 4000 5000'
    ],
    solve: (inp) => {
      const a = inp.trim().split(/\s+/).map(Number);
      let eaten = 0;
      for (let i = 0; i < 5; i++) {
        eaten += a[i] % 3;
        const share = Math.floor(a[i] / 3);
        a[i] = share;
        a[(i + 4) % 5] += share;
        a[(i + 1) % 5] += share;
      }
      return `${a.join(' ')}\n${eaten}`;
    }
  },
  {
    id: 'B2021',
    title: '输出保留 3 位小数的浮点数',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '浮点数'],
    description: '读入一个浮点数，保留小数点后 $3$ 位输出。',
    inputFormat: '一行一个实数。',
    outputFormat: '一行一个实数，保留 $3$ 位小数。',
    samples: [{ input: '12.34521', output: '12.345' }],
    hint: '使用 `printf("%.3f\\n", x)` 或 `fixed << setprecision(3)`。',
    solution: {
      approach: '读入浮点数并保留 3 位小数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double x;
    cin >> x;
    printf("%.3f\\n", x);
    return 0;
}`,
      python: `print(f"{float(input()):.3f}")`
    },
    genInputs: () => ['12.34521', '0', '3.14159', '-5.6789', '100', '0.0004', '0.0006', '99.9999', '-0.1234', '2026.5'],
    solve: (inp) => Number(inp.trim()).toFixed(3)
  },
  {
    id: 'B2022',
    title: '输出保留 12 位小数的浮点数',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '浮点数'],
    description: '读入一个双精度浮点数，保留小数点后 $12$ 位输出。',
    inputFormat: '一行一个双精度实数。',
    outputFormat: '一行一个实数，保留 $12$ 位小数。',
    samples: [{ input: '3.1415926535798932', output: '3.141592653580' }],
    hint: '必须使用双精度 `double`（单精度 `float` 只有约 7 位有效数字，会导致精度丢失）。',
    solution: {
      approach: '用 `double` 读入并保留 12 位小数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double x;
    cin >> x;
    printf("%.12f\\n", x);
    return 0;
}`,
      python: `print(f"{float(input()):.12f}")`
    },
    genInputs: () => ['3.1415926535798932', '1.0', '0.12345678901234', '-2.71828182845904', '100.5', '0.000000000001', '42.42', '-0.5', '999.123456789123', '1.414213562373'],
    solve: (inp) => Number(inp.trim()).toFixed(12)
  },
  {
    id: 'B2023',
    title: '空格分隔输出',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '格式化输出'],
    description: '读入一个字符、一个整数、一个单精度浮点数和一个双精度浮点数，然后按顺序在同一行输出它们，彼此用一个空格隔开；其中两个浮点数均保留 $6$ 位小数。',
    inputFormat: '共四行（或空格分隔）：依次为一个字符、一个整数、一个单精度浮点数、一个双精度浮点数。',
    outputFormat: '一行，按顺序输出这四个量，中间用单个空格隔开，浮点数保留 $6$ 位小数。',
    samples: [{ input: 'a\n12\n2.3\n3.2', output: 'a 12 2.300000 3.200000' }],
    hint: '注意用 `scanf(" %c", &ch)` 或 `cin >> ch` 读入字符以跳过可能的空白符。',
    solution: {
      approach: '依次读入四类变量，使用格式化输出并保留 6 位小数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    char c; int i; double f, d;
    cin >> c >> i >> f >> d;
    printf("%c %d %.6f %.6f\\n", c, i, f, d);
    return 0;
}`,
      python: `import sys
t = sys.stdin.read().split()
print(f"{t[0]} {int(t[1])} {float(t[2]):.6f} {float(t[3]):.6f}")`
    },
    genInputs: () => [
      'a\n12\n2.3\n3.2',
      'Z\n-5\n0.5\n1.25',
      '#\n0\n3.14\n2.71828',
      'X\n1000\n12.5\n99.125',
      'k\n42\n0.0\n0.0',
      'A\n2026\n1.5\n2.5',
      '9\n-100\n7.125\n8.875',
      'm\n7\n0.25\n0.75',
      '+\n999\n10.0\n20.0',
      'q\n1\n4.5\n6.25'
    ],
    solve: (inp) => {
      const [c, i, f, d] = inp.trim().split(/\s+/);
      return `${c} ${parseInt(i, 10)} ${Number(f).toFixed(6)} ${Number(d).toFixed(6)}`;
    }
  },
  {
    id: 'B2024',
    title: '输出浮点数',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '格式化输出'],
    description: '读入一个双精度浮点数，分 $4$ 行依次按以下四种格式输出：\n1. 按 `%f` 输出（默认保留 6 位小数）；\n2. 按 `%.5f` 输出（保留 5 位小数）；\n3. 按 `%e` 输出（科学计数法，小数点后 6 位，指数至少两位）；\n4. 按 `%g` 输出（6 位有效数字的简洁格式）。',
    inputFormat: '一行一个双精度浮点数 $x$。',
    outputFormat: '共 $4$ 行，分别对应上述四种格式的输出结果。',
    samples: [{ input: '12.3456789', output: '12.345679\n12.34568\n1.234568e+01\n12.3457' }],
    hint: 'C/C++ 直接使用 `printf("%f\\n%.5f\\n%e\\n%g\\n", x, x, x, x);` 即可完美匹配标准格式。',
    solution: {
      approach: '使用 C 标准库 `printf` 的 `%f`、`%.5f`、`%e`、`%g` 四种格式符输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double x;
    cin >> x;
    printf("%f\\n%.5f\\n%e\\n%g\\n", x, x, x, x);
    return 0;
}`,
      python: `x = float(input())
print(f"{x:f}")
print(f"{x:.5f}")
print(f"{x:e}")
print(f"{x:g}")`
    },
    genInputs: () => ['12.3456789', '3.1415926', '0.5', '100.25', '-7.891234', '1234.5', '0.0012345', '99.9', '1.23456', '2026.126'],
    solve: (inp) => {
      const x = Number(inp.trim());
      const f6 = x.toFixed(6);
      const f5 = x.toFixed(5);
      // Match C %e (two-digit exponent, e.g. 1.234568e+01)
      const expParts = x.toExponential(6).split('e');
      const sign = expParts[1][0];
      const mag = expParts[1].slice(1).padStart(2, '0');
      const eFmt = `${expParts[0]}e${sign}${mag}`;
      // Match C %g (6 significant digits, strip trailing zeros)
      const absX = Math.abs(x);
      let gFmt;
      if (absX === 0) {
        gFmt = '0';
      } else {
        const exp10 = Math.floor(Math.log10(absX));
        if (exp10 < -4 || exp10 >= 6) {
          const ep = x.toExponential(5).split('e');
          const mant = ep[0].replace(/\.?0+$/, '');
          gFmt = `${mant}e${ep[1][0]}${ep[1].slice(1).padStart(2, '0')}`;
        } else {
          gFmt = Number(x.toPrecision(6)).toString();
        }
      }
      return `${f6}\n${f5}\n${eFmt}\n${gFmt}`;
    }
  },
  {
    id: 'B2025',
    title: '输出字符菱形',
    listId: 'list-2',
    difficulty: '入门',
    tags: ['顺序结构', '字符'],
    description: '请用星号 `*` 构造一个对角线长度为 $5$ 个字符、倾斜放置的实心字符菱形（共 $5$ 行）。',
    inputFormat: '本题无输入。',
    outputFormat: '输出由 `*` 组成的 $5$ 行对称菱形。',
    samples: [{ input: '', output: '  *\n ***\n*****\n ***\n  *' }],
    hint: '本题直接输出固定图案，注意每行左侧的空格个数依次为 2、1、0、1、2。',
    solution: {
      approach: '直接按行输出 5 行菱形图案。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    cout << "  *\\n ***\\n*****\\n ***\\n  *\\n";
    return 0;
}`,
      python: `print("  *\\n ***\\n*****\\n ***\\n  *")`
    },
    genInputs: () => Array.from({ length: 10 }, () => ''),
    solve: () => '  *\n ***\n*****\n ***\n  *'
  }
];

module.exports = PROBLEMS_B2001_B2025;
