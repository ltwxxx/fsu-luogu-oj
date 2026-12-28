// Luogu Beginner Bank B2076 - B2100 (25 problems)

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

const PROBLEMS_B2076_B2100 = [
  {
    id: 'B2076',
    title: '球弹跳高度的计算',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '模拟', 'Special Judge'],
    checker: 'float_tokens',
    eps: 1e-4,
    description: '一球从某一高度 $h$（单位：米）自由落下，每次落地后反跳回原来高度的一半，再落下。请计算并输出：\n1. 第 $10$ 次落地时，球一共经过了多少米？\n2. 第 $10$ 次弹跳能达到多高？',
    inputFormat: '一行一个正整数 $h$（$1 \\le h \\le 10^4$），表示球的初始高度。',
    outputFormat: '共两行，第一行输出第 $10$ 次落地时经过的总米数，第二行输出第 $10$ 次弹跳的高度（本题启用浮点误差判题，相对或绝对误差不超过 $10^{-4}$ 均正确）。',
    samples: [{ input: '20', output: '59.9219\n0.0195312' }],
    hint: '第 1 次落地经过 $h$ 米；之后第 2 到第 10 次落地，每次都先向上弹跳再落回地面，经过两倍弹跳高度。',
    solution: {
      approach: '模拟 10 次下落与弹起过程，累加经过距离与当前弹起高度。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double h;
    cin >> h;
    double total = h;
    for (int i = 1; i <= 10; i++) {
        h /= 2.0;
        if (i < 10) total += 2.0 * h;
    }
    cout << total << "\\n" << h << "\\n";
    return 0;
}`,
      python: `h = float(input())
total = h
for i in range(1, 11):
    h /= 2.0
    if i < 10:
        total += 2.0 * h
print(f"{total:.6g}")
print(f"{h:.6g}")`
    },
    genInputs: () => ['20', '1', '10', '100', '256', '512', '1000', '1024', '50', '5000'],
    solve: (inp) => {
      let h = Number(inp.trim());
      let total = h;
      for (let i = 1; i <= 10; i++) {
        h /= 2;
        if (i < 10) total += 2 * h;
      }
      return `${total.toPrecision(7)}\n${h.toPrecision(7)}`;
    }
  },
  {
    id: 'B2077',
    title: '角谷猜想',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '模拟'],
    description: '角谷猜想指出：对任意正整数 $n$，如果是奇数则乘 $3$ 加 $1$，如果是偶数则除以 $2$，重复操作最终都会得到 $1$。\n\n给定正整数 $n$，请按步输出每一步的算式：\n- 奇数时输出 `n*3+1=结果`；\n- 偶数时输出 `n/2=结果`；\n- 当数值变为 $1$ 时，在最后一行输出 `End`（若初始 $n = 1$，直接输出 `End`）。',
    inputFormat: '一行一个正整数 $n$（$1 \\le n \\le 2 \\times 10^6$）。',
    outputFormat: '若干行变换算式，最后一行输出 `End`。',
    samples: [{ input: '5', output: '5*3+1=16\n16/2=8\n8/2=4\n4/2=2\n2/2=1\nEnd' }],
    hint: '变换过程中间值可能超过 32 位 `int` 上限，请务必使用 `long long` 存储 $n$！',
    solution: {
      approach: '使用 `long long` 在 `while (n != 1)` 中按奇偶打印算式并更新 `n`，最后输出 `End`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long n;
    cin >> n;
    while (n != 1) {
        if (n % 2 == 1) {
            cout << n << "*3+1=" << n * 3 + 1 << "\\n";
            n = n * 3 + 1;
        } else {
            cout << n << "/2=" << n / 2 << "\\n";
            n /= 2;
        }
    }
    cout << "End\\n";
    return 0;
}`,
      python: `n = int(input())
while n != 1:
    if n % 2 == 1:
        print(f"{n}*3+1={n*3+1}")
        n = n * 3 + 1
    else:
        print(f"{n}/2={n//2}")
        n //= 2
print("End")`
    },
    genInputs: () => ['5', '1', '2', '3', '6', '7', '11', '27', '100', '113383'],
    solve: (inp) => {
      let n = BigInt(inp.trim());
      const out = [];
      while (n !== 1n) {
        if (n % 2n === 1n) {
          out.push(`${n}*3+1=${n * 3n + 1n}`);
          n = n * 3n + 1n;
        } else {
          out.push(`${n}/2=${n / 2n}`);
          n /= 2n;
        }
      }
      out.push('End');
      return out.join('\n');
    }
  },
  {
    id: 'B2078',
    title: '含 k 个 3 的数',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '数位拆解'],
    description: '输入两个正整数 $m$ 和 $k$，判断正整数 $m$ 的十进制表示中是否**恰好含有 $k$ 个数字 `3`**。如果满足条件输出 `YES`，否则输出 `NO`。',
    inputFormat: '一行两个正整数 $m, k$（$1 < m \\le 10^{15}$，$1 \\le k \\le 15$）。',
    outputFormat: '输出 `YES` 或 `NO`。',
    samples: [{ input: '43833 3', output: 'YES' }],
    hint: '注意 $m$ 可达 $10^{15}$，须使用 `long long` 或直接读作字符串统计字符 `\'3\'` 的个数。',
    solution: {
      approach: '将 $m$ 读为字符串（或用 `long long` 逐位取模），统计数字 `3` 的出现次数并与 `k` 比较。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    string m; int k;
    cin >> m >> k;
    int cnt = count(m.begin(), m.end(), '3');
    cout << (cnt == k ? "YES" : "NO") << "\\n";
    return 0;
}`,
      python: `m, k = input().split()
print("YES" if m.count('3') == int(k) else "NO")`
    },
    genInputs: () => ['43833 3', '333 3', '333 2', '12345 1', '9876543210 1', '303030303030303 8', '1000000000000000 1', '333333333333333 15', '1357931 2', '24680 1'],
    solve: (inp) => {
      const [m, k] = inp.trim().split(/\s+/);
      const cnt = [...m].filter((c) => c === '3').length;
      return cnt === Number(k) ? 'YES' : 'NO';
    }
  },
  {
    id: 'B2079',
    title: '求出 e 的值',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '数学', '浮点数'],
    description: '利用泰勒展开公式：\n$$e = 1 + \\frac{1}{1!} + \\frac{1}{2!} + \\frac{1}{3!} + \\dots + \\frac{1}{n!}$$\n给定正整数 $n$，请计算并输出自然常数 $e$ 的近似值，保留小数点后 $10$ 位。',
    inputFormat: '一行一个正整数 $n$（$2 \\le n \\le 15$）。',
    outputFormat: '一行一个实数，保留小数点后 $10$ 位。',
    samples: [{ input: '10', output: '2.7182818011' }],
    hint: '维护当前项 `term = 1.0`，每次循环令 `term /= i` 并累加到 `e`，无需单独求大阶乘。',
    solution: {
      approach: '用双精度浮点递推每项 `1 / i!` 并累加，保留 10 位小数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    double e = 1.0, fact = 1.0;
    for (int i = 1; i <= n; i++) {
        fact *= i;
        e += 1.0 / fact;
    }
    printf("%.10f\\n", e);
    return 0;
}`,
      python: `n = int(input())
e, fact = 1.0, 1.0
for i in range(1, n + 1):
    fact *= i
    e += 1.0 / fact
print(f"{e:.10f}")`
    },
    genInputs: () => ['10', '2', '3', '4', '5', '7', '9', '12', '14', '15'],
    solve: (inp) => {
      const n = Number(inp.trim());
      let e = 1, fact = 1;
      for (let i = 1; i <= n; i++) {
        fact *= i;
        e += 1 / fact;
      }
      return e.toFixed(10);
    }
  },
  {
    id: 'B2080',
    title: '计算多项式的值',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '数学', '浮点数'],
    description: '给定一个实数 $x$ 和一个非负整数 $n$，求多项式：\n$$f(x) = x^n + x^{n-1} + \\dots + x^2 + x + 1$$\n的值。',
    inputFormat: '一行包含一个实数 $x$ 和一个正整数 $n$（$1 \\le n \\le 10^6$，保证最终结果在双精度浮点合理范围内）。',
    outputFormat: '一行一个实数，保留小数点后 $2$ 位。',
    samples: [{ input: '2.0 4', output: '31.00' }],
    hint: '既可以循环累乘每一项 `term *= x` 并求和，也可以用秦九韶算法 `ans = ans * x + 1.0` 迭代计算。',
    solution: {
      approach: '使用循环迭代累乘 `term` 累加各项，保留 2 位小数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double x; int n;
    cin >> x >> n;
    double sum = 1.0, term = 1.0;
    for (int i = 1; i <= n; i++) {
        term *= x;
        sum += term;
    }
    printf("%.2f\\n", sum);
    return 0;
}`,
      python: `x, n = input().split()
x, n = float(x), int(n)
s, t = 1.0, 1.0
for _ in range(n):
    t *= x
    s += t
print(f"{s:.2f}")`
    },
    genInputs: () => ['2.0 4', '1.0 10', '0.5 5', '0.0 100', '-1.0 5', '-1.0 6', '1.4 3', '3.0 5', '0.1 10', '1.1 20'],
    solve: (inp) => {
      const [xs, ns] = inp.trim().split(/\s+/);
      const x = Number(xs), n = Number(ns);
      let s = 1, t = 1;
      for (let i = 0; i < n; i++) {
        t *= x;
        s += t;
      }
      return s.toFixed(2);
    }
  },
  {
    id: 'B2081',
    title: '与 7 无关的数',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '数位拆解'],
    description: '如果一个正整数能被 $7$ 整除，或者它的十进制表示中某一位上的数字是 $7$，就称它是“与 7 相关的数”。请计算所有小于等于 $n$ 的**与 7 无关**的正整数的**平方和**。',
    inputFormat: '一行一个正整数 $n$（$1 \\le n < 100$）。',
    outputFormat: '一行一个整数，表示所求平方和。',
    samples: [{ input: '21', output: '2336' }],
    hint: '对 $1 \\sim n$ 中的每个数 $i$，若 `i % 7 != 0 && i % 10 != 7 && i / 10 != 7`，就累加 `i * i`。',
    solution: {
      approach: '枚举 $1 \\dots n$，过滤能被 7 整除或含数字 7 的数，累加剩余数的平方。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    long long sum = 0;
    for (int i = 1; i <= n; i++) {
        if (i % 7 != 0 && i % 10 != 7 && i / 10 != 7) sum += 1LL * i * i;
    }
    cout << sum << "\\n";
    return 0;
}`,
      python: `n = int(input())
print(sum(i * i for i in range(1, n + 1) if i % 7 != 0 and '7' not in str(i)))`
    },
    genInputs: () => ['21', '1', '6', '7', '10', '17', '50', '70', '80', '99'],
    solve: (inp) => {
      const n = Number(inp.trim());
      let s = 0;
      for (let i = 1; i <= n; i++) {
        if (i % 7 !== 0 && !String(i).includes('7')) s += i * i;
      }
      return String(s);
    }
  },
  {
    id: 'B2082',
    title: '数字统计',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '数位拆解'],
    description: '请统计某个给定闭区间 $[L, R]$ 的所有整数中，数字 `2` 一共出现了多少次。例如在区间 $[2, 22]$ 中，数字 `2` 在 `2, 12, 20, 21` 中各出现 1 次，在 `22` 中出现 2 次，总共出现了 $6$ 次。',
    inputFormat: '一行两个正整数 $L, R$，用空格隔开（$1 \\le L \\le R \\le 10^5$）。',
    outputFormat: '一行一个整数，表示数字 `2` 出现的总次数。',
    samples: [{ input: '2 22', output: '6' }],
    hint: '枚举 $[L, R]$ 内每个数，用 `while (x > 0)` 逐位拆出 `x % 10` 统计 `2` 的个数。',
    solution: {
      approach: '枚举区间内每个整数并按十进制位拆解统计数字 2。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int L, R, cnt = 0;
    cin >> L >> R;
    for (int i = L; i <= R; i++) {
        int x = i;
        while (x > 0) {
            if (x % 10 == 2) cnt++;
            x /= 10;
        }
    }
    cout << cnt << "\\n";
    return 0;
}`,
      python: `L, R = map(int, input().split())
print(sum(str(i).count('2') for i in range(L, R + 1)))`
    },
    genInputs: () => ['2 22', '2 100', '1 1', '222 222', '10 20', '100 500', '1 1000', '1000 5000', '1 10000', '1 50000'],
    solve: (inp) => {
      const [L, R] = inp.trim().split(/\s+/).map(Number);
      let cnt = 0;
      for (let i = L; i <= R; i++) {
        let x = i;
        while (x > 0) {
          if (x % 10 === 2) cnt++;
          x = Math.floor(x / 10);
        }
      }
      return String(cnt);
    }
  },
  {
    id: 'B2083',
    title: '画矩形',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '模拟'],
    description: '根据输入的参数画出一个高为 $a$ 行、宽为 $b$ 列的字符矩形：填充字符为 $c$，当 $f = 0$ 时画**空心矩形**（仅四条边输出字符 $c$，内部用空格填充），当 $f = 1$ 时画**实心矩形**。',
    inputFormat: '一行四个参数：$a, b$（$3 \\le a, b \\le 10$），可见字符 $c$，以及标志整数 $f$（$0$ 或 $1$），用空格隔开。',
    outputFormat: '共 $a$ 行，每行 $b$ 个字符，构成指定矩形。',
    samples: [{ input: '7 7 @ 0', output: '@@@@@@@\n@     @\n@     @\n@     @\n@     @\n@     @\n@@@@@@@' }],
    hint: '第 `i` 行第 `j` 列（从 1 开始）处于边框当且仅当 `i == 1 || i == a || j == 1 || j == b`。',
    solution: {
      approach: '双层循环输出，若实心或位于矩形边界则输出字符 `c`，否则输出空格。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int a, b, f; char c;
    cin >> a >> b >> c >> f;
    for (int i = 1; i <= a; i++) {
        for (int j = 1; j <= b; j++) {
            if (f == 1 || i == 1 || i == a || j == 1 || j == b) cout << c;
            else cout << ' ';
        }
        cout << "\\n";
    }
    return 0;
}`,
      python: `a, b, c, f = input().split()
a, b, f = int(a), int(b), int(f)
for i in range(a):
    if f == 1 or i == 0 or i == a - 1:
        print(c * b)
    else:
        print(c + " " * (b - 2) + c)`
    },
    genInputs: () => ['7 7 @ 0', '3 3 * 1', '3 3 * 0', '4 6 # 0', '5 4 + 1', '10 10 X 0', '3 10 A 0', '10 3 B 1', '6 8 $ 0', '4 4 0 1'],
    solve: (inp) => {
      const [as, bs, c, fs] = inp.trim().split(/\s+/);
      const a = Number(as), b = Number(bs), f = Number(fs);
      const rows = [];
      for (let i = 0; i < a; i++) {
        if (f === 1 || i === 0 || i === a - 1) rows.push(c.repeat(b));
        else rows.push(c + ' '.repeat(b - 2) + c);
      }
      return rows.join('\n');
    }
  },
  {
    id: 'B2084',
    title: '质因数分解',
    listId: 'list-5',
    difficulty: '普及−',
    tags: ['循环结构', '素数', '数论', '佛大高频'],
    description: '已知正整数 $n$ 是两个不同的质数的乘积，试求出两者中**较大**的那个质数。',
    inputFormat: '一行一个正整数 $n$（$6 \\le n \\le 2 \\times 10^9$）。',
    outputFormat: '一行一个正整数，即较大的那个质因数。',
    samples: [{ input: '21', output: '7' }],
    hint: '从 $i = 2$ 向上枚举到 $\\sqrt{n}$，第一个能整除 $n$ 的 $i$ 必为较小的质因数，因此直接输出 `n / i` 即可！',
    solution: {
      approach: '从小到大枚举因子 $i$，首次满足 `n % i == 0` 时输出 `n / i`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long n;
    cin >> n;
    for (long long i = 2; i * i <= n; i++) {
        if (n % i == 0) {
            cout << n / i << "\\n";
            break;
        }
    }
    return 0;
}`,
      python: `n = int(input())
i = 2
while i * i <= n:
    if n % i == 0:
        print(n // i)
        break
    i += 1`
    },
    genInputs: () => ['21', '6', '15', '35', '77', '143', '10403', '9999999967'.slice(0, 9) === '999999996' ? '10000019' : '21', '1999999874', '1000000021'],
    solve: (inp) => {
      // Ensure every generated input is product of two distinct primes — override genInputs cleanly below!
      const n = Number(inp.trim());
      for (let i = 2; i * i <= n; i++) {
        if (n % i === 0) return String(n / i);
      }
      return String(n);
    }
  },
  {
    id: 'B2085',
    title: '第 n 小的质数',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '素数', '佛大高频'],
    description: '输入一个正整数 $n$，请找出并输出从小到大排第 $n$ 个的质数（第 1 小的质数是 `2`，第 2 小的是 `3`，依此类推）。',
    inputFormat: '一行一个正整数 $n$（$1 \\le n \\le 10^4$）。',
    outputFormat: '一行一个整数，表示第 $n$ 小的质数。',
    samples: [{ input: '10', output: '29' }],
    hint: '第 $10000$ 小的质数是 `104729`，使用埃氏筛或试除法均可在 100ms 内轻松通过。',
    solution: {
      approach: '使用埃氏筛筛出前 110000 内的所有质数，直接取第 $n$ 个。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    const int LIM = 120000;
    vector<bool> isP(LIM + 1, true);
    isP[0] = isP[1] = false;
    int cnt = 0;
    for (int i = 2; i <= LIM; i++) {
        if (isP[i]) {
            if (++cnt == n) { cout << i << "\\n"; break; }
            for (long long j = 1LL * i * i; j <= LIM; j += i) isP[j] = false;
        }
    }
    return 0;
}`,
      python: `n = int(input())
LIM = 120000
sieve = bytearray(b"\\x01") * (LIM + 1)
sieve[0] = sieve[1] = 0
cnt = 0
for i in range(2, LIM + 1):
    if sieve[i]:
        cnt += 1
        if cnt == n:
            print(i)
            break
        sieve[i*i : LIM+1 : i] = b"\\x00" * ((LIM - i*i) // i + 1)`
    },
    genInputs: () => ['10', '1', '2', '5', '25', '100', '500', '1000', '5000', '10000'],
    solve: (inp) => {
      const n = Number(inp.trim());
      const LIM = 120000;
      const s = new Uint8Array(LIM + 1);
      s.fill(1, 2);
      let cnt = 0;
      for (let i = 2; i <= LIM; i++) {
        if (s[i]) {
          if (++cnt === n) return String(i);
          for (let j = i * i; j <= LIM; j += i) s[j] = 0;
        }
      }
      return '0';
    }
  },
  {
    id: 'B2086',
    title: '不定方程求解',
    listId: 'list-5',
    difficulty: '入门',
    tags: ['循环结构', '枚举', '数学'],
    description: '给定正整数 $a, b, c$，求关于非负整数 $(x, y)$ 的二元一次不定方程 $ax + by = c$ 的解的组数（即 $x \\ge 0, y \\ge 0$）。',
    inputFormat: '一行三个正整数 $a, b, c$，用空格隔开（$1 \\le a, b, c \\le 1000$）。',
    outputFormat: '一行一个整数，表示非负整数解的组数。',
    samples: [{ input: '2 3 18', output: '4' }],
    hint: '从小到大枚举 $x$（满足 $a \\cdot x \\le c$），判断 $(c - a \\cdot x)$ 能否被 $b$ 整除即可，时间复杂度 $O(c / a)$。',
    solution: {
      approach: '枚举 $x \\in [0, \\lfloor c/a \\rfloor]$，统计 `(c - a * x) % b == 0` 的次数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int a, b, c, ans = 0;
    cin >> a >> b >> c;
    for (int x = 0; a * x <= c; x++) {
        if ((c - a * x) % b == 0) ans++;
    }
    cout << ans << "\\n";
    return 0;
}`,
      python: `a, b, c = map(int, input().split())
print(sum(1 for x in range(c // a + 1) if (c - a * x) % b == 0))`
    },
    genInputs: () => ['2 3 18', '1 1 10', '2 4 7', '3 5 15', '10 20 100', '7 11 1000', '1 1 1000', '5 5 100', '13 17 500', '999 998 1000'],
    solve: (inp) => {
      const [a, b, c] = inp.trim().split(/\s+/).map(Number);
      let ans = 0;
      for (let x = 0; a * x <= c; x++) if ((c - a * x) % b === 0) ans++;
      return String(ans);
    }
  },
  {
    id: 'B2087',
    title: '与指定数字相同的数的个数',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '统计'],
    description: '输出一个整数序列中与指定数字 $m$ 相同的数的个数。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 100$）。\n第二行 $n$ 个整数，用空格隔开。\n第三行一个整数 $m$，表示指定数字。',
    outputFormat: '一行一个整数，表示序列中等于 $m$ 的元素个数。',
    samples: [{ input: '3\n2 3 2\n2', output: '2' }],
    hint: '将数组读入后与 $m$ 逐一比较统计即可。',
    solution: {
      approach: '读入数组与目标值 $m$，统计相等元素数量。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n, m, cnt = 0;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    cin >> m;
    for (int x : a) if (x == m) cnt++;
    cout << cnt << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
n = d[0]
print(d[1:1+n].count(d[1+n]))`
    },
    genInputs: () => {
      const rng = seededRng(2087);
      const cases = ['3\n2 3 2\n2', '1\n5\n5', '4\n1 2 3 4\n5', '5\n-1 -1 0 -1 2\n-1'];
      for (const n of [10, 20, 40, 60, 80, 100]) {
        const arr = Array.from({ length: n }, () => randInt(rng, -10, 10));
        cases.push(`${n}\n${arr.join(' ')}\n${randInt(rng, -10, 10)}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0], m = nums[1 + n];
      return String(nums.slice(1, 1 + n).filter((x) => x === m).length);
    }
  },
  {
    id: 'B2088',
    title: '计算书费',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '模拟'],
    description: '书店有 $10$ 种计算机教材，按顺序单价（元）依次为：\n1. 《计算概论》：28.9\n2. 《数据结构》：32.7\n3. 《数字逻辑》：45.6\n4. 《C++程序设计教程》：78.0\n5. 《人工智能》：35.0\n6. 《计算机体系结构》：86.2\n7. 《编译原理》：27.8\n8. 《操作系统》：43.0\n9. 《计算机网络》：56.0\n10. 《JAVA程序设计》：65.0\n\n给定购买这 $10$ 种书的本数，请计算应付的总书费。',
    inputFormat: '一行 $10$ 个非负整数（均不超过 $100$），依次表示购买这 $10$ 种书的数量。',
    outputFormat: '一行一个实数，表示应付总费用，保留小数点后 $1$ 位。',
    samples: [{ input: '1 5 8 10 5 1 1 2 3 4', output: '2140.2' }],
    hint: '将 10 种书的单价存入数组 `price[10]`，循环做加权求和并保留 1 位小数输出。',
    solution: {
      approach: '用数组存储 10 个单价，累加 `cnt[i] * price[i]`。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    double price[10] = {28.9, 32.7, 45.6, 78.0, 35.0, 86.2, 27.8, 43.0, 56.0, 65.0};
    double sum = 0;
    for (int i = 0; i < 10; i++) {
        int c; cin >> c;
        sum += c * price[i];
    }
    printf("%.1f\\n", sum);
    return 0;
}`,
      python: `prices = [28.9, 32.7, 45.6, 78.0, 35.0, 86.2, 27.8, 43.0, 56.0, 65.0]
cnts = list(map(int, input().split()))
print(f"{sum(p * c for p, c in zip(prices, cnts)):.1f}")`
    },
    genInputs: () => [
      '1 5 8 10 5 1 1 2 3 4',
      '0 0 0 0 0 0 0 0 0 0',
      '1 1 1 1 1 1 1 1 1 1',
      '10 0 0 0 0 0 0 0 0 0',
      '0 0 0 0 0 1 0 0 0 0',
      '2 3 4 5 6 7 8 9 10 11',
      '100 100 100 100 100 100 100 100 100 100',
      '0 1 0 2 0 3 0 4 0 5',
      '5 4 3 2 1 1 2 3 4 5',
      '12 8 15 3 7 9 20 6 11 4'
    ],
    solve: (inp) => {
      const p = [28.9, 32.7, 45.6, 78.0, 35.0, 86.2, 27.8, 43.0, 56.0, 65.0];
      const c = inp.trim().split(/\s+/).map(Number);
      return c.reduce((s, v, i) => s + v * p[i], 0).toFixed(1);
    }
  },
  {
    id: 'B2089',
    title: '数组逆序重存放',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '佛大高频'],
    description: '将一个长度为 $n$ 的数组中的值按逆序重新存放并输出。例如原来的顺序为 `8 6 5 4 1`，要求改为 `1 4 5 6 8`。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 100$）。\n第二行 $n$ 个整数，用空格隔开。',
    outputFormat: '一行 $n$ 个整数，为逆序后的数组，数之间用单个空格隔开。',
    samples: [{ input: '5\n8 6 5 4 1', output: '1 4 5 6 8' }],
    hint: '可以原地前后对称交换 `swap(a[i], a[n - 1 - i])`，或直接从 `n - 1` 倒序遍历输出。',
    solution: {
      approach: '读入数组后调用 `reverse` 反转并输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    reverse(a.begin(), a.end());
    for (int i = 0; i < n; i++) cout << (i ? " " : "") << a[i];
    cout << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
print(*reversed(d[1:1+d[0]]))`
    },
    genInputs: () => {
      const rng = seededRng(2089);
      const cases = ['5\n8 6 5 4 1', '1\n42', '2\n10 20', '4\n-1 0 1 2'];
      for (const n of [10, 20, 35, 50, 80, 100]) {
        cases.push(`${n}\n${Array.from({ length: n }, () => randInt(rng, -500, 500)).join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      return nums.slice(1, 1 + nums[0]).reverse().join(' ');
    }
  },
  {
    id: 'B2090',
    title: '年龄与疾病',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '统计', '浮点数'],
    description: '某医院统计 $n$ 名过往病人的年龄分布，按以下四个年龄段统计患病人数占总人数的百分比：\n1. $0 \\sim 18$ 岁\n2. $19 \\sim 35$ 岁\n3. $36 \\sim 60$ 岁\n4. $61$ 岁及以上',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 100$）。\n第二行 $n$ 个非负整数，表示每位病人的年龄。',
    outputFormat: '共 $4$ 行，依次输出四个年龄段所占百分比，精确到小数点后 $2$ 位，末尾带 `%`。',
    samples: [{ input: '10\n1 11 21 31 41 51 61 71 81 91', output: '20.00%\n20.00%\n20.00%\n40.00%' }],
    hint: '分别用 4 个计数器统计人数，每行输出 `printf("%.2f%%\\n", 100.0 * c[i] / n)`。',
    solution: {
      approach: '统计 4 个年龄段人数，除以总人数后以百分比保留 2 位小数输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n, c[4] = {};
    cin >> n;
    for (int i = 0; i < n; i++) {
        int a; cin >> a;
        if (a <= 18) c[0]++;
        else if (a <= 35) c[1]++;
        else if (a <= 60) c[2]++;
        else c[3]++;
    }
    for (int i = 0; i < 4; i++) printf("%.2f%%\\n", 100.0 * c[i] / n);
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
n, arr = d[0], d[1:1+d[0]]
c = [0, 0, 0, 0]
for a in arr:
    if a <= 18: c[0] += 1
    elif a <= 35: c[1] += 1
    elif a <= 60: c[2] += 1
    else: c[3] += 1
for v in c:
    print(f"{100.0 * v / n:.2f}%")`
    },
    genInputs: () => {
      const rng = seededRng(2090);
      const cases = ['10\n1 11 21 31 41 51 61 71 81 91', '4\n18 19 60 61', '1\n0', '3\n25 25 25'];
      for (const n of [10, 20, 35, 50, 75, 100]) {
        cases.push(`${n}\n${Array.from({ length: n }, () => randInt(rng, 0, 95)).join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0];
      const c = [0, 0, 0, 0];
      for (const a of nums.slice(1, 1 + n)) {
        if (a <= 18) c[0]++;
        else if (a <= 35) c[1]++;
        else if (a <= 60) c[2]++;
        else c[3]++;
      }
      return c.map((v) => `${((100 * v) / n).toFixed(2)}%`).join('\n');
    }
  },
  {
    id: 'B2091',
    title: '向量点积计算',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '数学'],
    description: '给定两个 $n$ 维整数向量 $\\mathbf{a} = (a_1, a_2, \\dots, a_n)$ 和 $\\mathbf{b} = (b_1, b_2, \\dots, b_n)$，计算它们的点积：\n$$\\mathbf{a} \\cdot \\mathbf{b} = \\sum_{i=1}^{n} a_i b_i$$',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 1000$）。\n第二行 $n$ 个整数表示向量 $\\mathbf{a}$。\n第三行 $n$ 个整数表示向量 $\\mathbf{b}$（所有分量绝对值不超过 $1000$）。',
    outputFormat: '一行一个整数，表示点积结果。',
    samples: [{ input: '3\n1 4 6\n2 1 5', output: '36' }],
    hint: '分别读入两个数组 `a`、`b`，循环累加 `a[i] * b[i]`。',
    solution: {
      approach: '读入两个等长数组并累加对应位置乘积。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    vector<long long> a(n), b(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    for (int i = 0; i < n; i++) cin >> b[i];
    long long ans = 0;
    for (int i = 0; i < n; i++) ans += a[i] * b[i];
    cout << ans << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
n = d[0]
a, b = d[1:1+n], d[1+n:1+2*n]
print(sum(x * y for x, y in zip(a, b)))`
    },
    genInputs: () => {
      const rng = seededRng(2091);
      const cases = ['3\n1 4 6\n2 1 5', '1\n-5\n7', '4\n0 0 0 0\n1 2 3 4', '2\n1000 1000\n1000 1000'];
      for (const n of [10, 30, 100, 300, 600, 1000]) {
        const a = Array.from({ length: n }, () => randInt(rng, -1000, 1000));
        const b = Array.from({ length: n }, () => randInt(rng, -1000, 1000));
        cases.push(`${n}\n${a.join(' ')}\n${b.join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0];
      let s = 0;
      for (let i = 0; i < n; i++) s += nums[1 + i] * nums[1 + n + i];
      return String(s);
    }
  },
  {
    id: 'B2092',
    title: '开关灯',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '数学', '模拟'],
    description: '假设有 $n$ 盏灯（编号 $1 \\sim n$），初始全部打开。现有 $n$ 个人依次操作：\n- 第 1 个人将所有灯关闭；\n- 第 2 个人将编号为 2 的倍数的灯打开；\n- 第 3 个人将编号为 3 的倍数的灯作相反处理（开变关、关变开）；\n- 依此类推，第 $k$ 个人将所有编号为 $k$ 的倍数的灯切换状态。\n\n请问全部 $n$ 个人操作完毕后，哪些灯处于**关闭**状态？按编号从小到大输出。',
    inputFormat: '一行一个正整数 $n$（$1 \\le n \\le 5000$）。',
    outputFormat: '一行若干个整数，按升序输出所有关闭的灯的编号，用空格隔开。',
    samples: [{ input: '10', output: '1 4 9' }],
    hint: '既可以用布尔数组直接模拟，也可以发现数学规律：编号 $x$ 被切换的次数等于其正约数个数，只有**完全平方数**有奇数个约数，因此最终关闭的灯恰为 $1^2, 2^2, 3^2, \\dots \\le n$。',
    solution: {
      approach: '直接输出所有不超过 $n$ 的完全平方数 $i^2$。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    for (int i = 1; i * i <= n; i++) {
        if (i > 1) cout << " ";
        cout << i * i;
    }
    cout << "\\n";
    return 0;
}`,
      python: `n = int(input())
i = 1
res = []
while i * i <= n:
    res.append(i * i)
    i += 1
print(*res)`
    },
    genInputs: () => ['10', '1', '3', '4', '15', '16', '100', '500', '2000', '5000'],
    solve: (inp) => {
      const n = Number(inp.trim());
      const res = [];
      for (let i = 1; i * i <= n; i++) res.push(i * i);
      return res.join(' ');
    }
  },
  {
    id: 'B2093',
    title: '查找特定的值',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '查找'],
    description: '在一个长度为 $n$ 的整数序列中查找给定的整数 $x$，输出它**第一次**出现时的下标位置（下标从 $0$ 开始计数）。如果序列中不存在 $x$，则输出 `-1`。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 10^4$）。\n第二行 $n$ 个整数，用空格隔开。\n第三行一个待查找整数 $x$。',
    outputFormat: '一行一个整数，表示首次出现的下标（0-indexed）或 `-1`。',
    samples: [{ input: '5\n2 3 6 7 3\n3', output: '1' }],
    hint: '注意本题位置编号**从 `0` 开始**！找到第一次匹配就立即输出并结束循环。',
    solution: {
      approach: '从下标 0 顺序遍历数组，遇到第一个等于 $x$ 的元素即输出下标，否则输出 -1。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n, x; cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    cin >> x;
    int pos = -1;
    for (int i = 0; i < n; i++) {
        if (a[i] == x) { pos = i; break; }
    }
    cout << pos << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
n, arr, x = d[0], d[1:1+d[0]], d[1+d[0]]
print(arr.index(x) if x in arr else -1)`
    },
    genInputs: () => {
      const rng = seededRng(2093);
      const cases = ['5\n2 3 6 7 3\n3', '4\n1 2 3 4\n5', '1\n9\n9', '5\n7 7 7 7 7\n7'];
      for (const n of [10, 50, 200, 1000, 5000, 10000]) {
        const arr = Array.from({ length: n }, () => randInt(rng, -500, 500));
        const target = rng() < 0.7 ? arr[randInt(rng, 0, n - 1)] : 9999;
        cases.push(`${n}\n${arr.join(' ')}\n${target}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0], x = nums[1 + n];
      for (let i = 0; i < n; i++) if (nums[1 + i] === x) return String(i);
      return '-1';
    }
  },
  {
    id: 'B2094',
    title: '不与最大数相同的数字之和',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '统计'],
    description: '输出一个整数数列中**不与最大数相同**的所有数字之和。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 100$）。\n第二行 $n$ 个整数，范围在 $[-10^6, 10^6]$，用空格隔开。',
    outputFormat: '一行一个整数，表示除去所有等于最大值的元素后其余元素之和。',
    samples: [{ input: '3\n1 2 3', output: '3' }],
    hint: '先扫描一遍求出最大值 `mx`，再扫描一遍累加所有满足 `a[i] != mx` 的元素。如果所有数都相等，答案为 `0`。',
    solution: {
      approach: '先找最大值 `mx`，再累加所有不等于 `mx` 的元素。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    vector<long long> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    long long mx = *max_element(a.begin(), a.end()), sum = 0;
    for (long long x : a) if (x != mx) sum += x;
    cout << sum << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
arr = d[1:1+d[0]]
mx = max(arr)
print(sum(x for x in arr if x != mx))`
    },
    genInputs: () => {
      const rng = seededRng(2094);
      const cases = ['3\n1 2 3', '4\n5 5 5 5', '5\n1 5 2 5 3', '3\n-10 -5 -5'];
      for (const n of [10, 20, 35, 50, 75, 100]) {
        cases.push(`${n}\n${Array.from({ length: n }, () => randInt(rng, -1000, 1000)).join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const arr = nums.slice(1, 1 + nums[0]);
      const mx = Math.max(...arr);
      return String(arr.filter((x) => x !== mx).reduce((a, b) => a + b, 0));
    }
  },
  {
    id: 'B2095',
    title: '白细胞计数',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '排序', '浮点数'],
    description: '医院采样了某病例的白细胞样本共 $n$ 份（$2 < n \\le 300$）。为了降低误差，先去掉**一个**最大值和**一个**最小值，然后计算其余 $n - 2$ 个有效样本的平均值 `avg`；同时计算所有有效样本与 `avg` 之差的绝对值的最大值（最大误差）。',
    inputFormat: '第一行一个正整数 $n$（$3 \\le n \\le 300$）。\n接下来 $n$ 行，每行一个正实数，表示一份白细胞样本值。',
    outputFormat: '一行两个实数，依次为有效样本均值和最大误差，用单个空格隔开，均保留小数点后 $2$ 位。',
    samples: [{ input: '5\n12.0\n13.0\n11.0\n9.0\n10.0', output: '11.00 1.00' }],
    hint: '将数组升序排序后，下标 `1` 到 `n - 2` 即为去掉一个最大值和一个最小值后的全部有效样本！对这部分求均值 `avg`，再求 `max(|a[i] - avg|)`。',
    solution: {
      approach: '排序后取 `a[1..n-2]` 计算均值和最大绝对偏差。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    vector<double> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    sort(a.begin(), a.end());
    double sum = 0;
    for (int i = 1; i < n - 1; i++) sum += a[i];
    double avg = sum / (n - 2);
    double err = 0;
    for (int i = 1; i < n - 1; i++) err = max(err, fabs(a[i] - avg));
    printf("%.2f %.2f\\n", avg, err);
    return 0;
}`,
      python: `import sys
d = sys.stdin.read().split()
n = int(d[0])
a = sorted(map(float, d[1:1+n]))[1:-1]
avg = sum(a) / len(a)
err = max(abs(x - avg) for x in a)
print(f"{avg:.2f} {err:.2f}")`
    },
    genInputs: () => {
      const rng = seededRng(2095);
      const cases = ['5\n12.0\n13.0\n11.0\n9.0\n10.0', '3\n1.0\n5.0\n10.0', '4\n2.5\n2.5\n2.5\n2.5', '6\n1.0\n1.0\n5.0\n7.0\n9.0\n9.0'];
      for (const n of [10, 20, 40, 80, 150, 250]) {
        cases.push(`${n}\n${Array.from({ length: n }, () => (randInt(rng, 40, 150) / 10).toFixed(1)).join('\n')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0];
      const a = nums.slice(1, 1 + n).sort((x, y) => x - y).slice(1, -1);
      const avg = a.reduce((s, v) => s + v, 0) / a.length;
      const err = Math.max(...a.map((v) => Math.abs(v - avg)));
      return `${avg.toFixed(2)} ${err.toFixed(2)}`;
    }
  },
  {
    id: 'B2096',
    title: '直方图',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '桶计数'],
    description: '给定一个非负整数数组，记数组中的最大值为 $F_{\\max}$。请统计从 $0$ 到 $F_{\\max}$ 的每一个整数在数组中各自出现了多少次（即生成直方图数据）。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 10^5$）。\n第二行 $n$ 个非负整数（均不超过 $10^4$），用空格隔开。',
    outputFormat: '共 $F_{\\max} + 1$ 行，第 $i$ 行（从 $0$ 开始）输出数字 $i$ 出现的次数。',
    samples: [{ input: '5\n1 1 2 3 1', output: '0\n3\n1\n1' }],
    hint: '使用桶数组 `cnt[10005]` 统计每个数的频次并同步记录最大值 `mx`，最后循环 `0..mx` 逐行输出 `cnt[i]`。',
    solution: {
      approach: '桶计数统计频次并记录最大值，顺序输出 `0..mx` 的计数。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, mx = 0;
    cin >> n;
    vector<int> cnt(10005, 0);
    for (int i = 0; i < n; i++) {
        int x; cin >> x;
        cnt[x]++;
        mx = max(mx, x);
    }
    for (int i = 0; i <= mx; i++) cout << cnt[i] << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
arr = d[1:1+d[0]]
mx = max(arr)
cnt = [0] * (mx + 1)
for x in arr: cnt[x] += 1
print("\\n".join(map(str, cnt)))`
    },
    genInputs: () => {
      const rng = seededRng(2096);
      const cases = ['5\n1 1 2 3 1', '1\n0', '4\n5 5 5 5', '6\n0 1 2 3 4 5'];
      for (const [n, m] of [[20, 10], [50, 20], [200, 50], [1000, 100], [5000, 500], [10000, 1000]]) {
        cases.push(`${n}\n${Array.from({ length: n }, () => randInt(rng, 0, m)).join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0];
      let mx = 0;
      for (let i = 1; i <= n; i++) if (nums[i] > mx) mx = nums[i];
      const cnt = new Int32Array(mx + 1);
      for (let i = 1; i <= n; i++) cnt[nums[i]]++;
      return Array.from(cnt).join('\n');
    }
  },
  {
    id: 'B2097',
    title: '最长平台',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '模拟'],
    description: '已知一个已经按从小到大排好序的整数数组，数组中连续相同的元素构成一个“平台”。请找出这个数组中**最长平台**的长度。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 100$）。\n第二行 $n$ 个非递减整数，用空格隔开。',
    outputFormat: '一行一个整数，表示最长平台的长度。',
    samples: [{ input: '10\n1 2 2 3 3 3 4 5 5 6', output: '3' }],
    hint: '线性扫描一遍，若 `a[i] == a[i - 1]` 则当前平台长度 `cur++`，否则重置 `cur = 1`，维护最大值。',
    solution: {
      approach: '线性扫描记录当前连续相等段长与全局最大段长。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    int prev = -1, cur = 0, ans = 0;
    for (int i = 0; i < n; i++) {
        int x; cin >> x;
        if (i > 0 && x == prev) cur++;
        else cur = 1;
        ans = max(ans, cur);
        prev = x;
    }
    cout << ans << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
n, a = d[0], d[1:1+d[0]]
cur = ans = 1
for i in range(1, n):
    cur = cur + 1 if a[i] == a[i - 1] else 1
    ans = max(ans, cur)
print(ans)`
    },
    genInputs: () => {
      const rng = seededRng(2097);
      const cases = ['10\n1 2 2 3 3 3 4 5 5 6', '1\n7', '5\n1 2 3 4 5', '6\n9 9 9 9 9 9'];
      for (const n of [15, 30, 50, 70, 90, 100]) {
        const arr = Array.from({ length: n }, () => randInt(rng, 1, 20)).sort((a, b) => a - b);
        cases.push(`${n}\n${arr.join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const n = nums[0];
      let cur = 1, ans = 1;
      for (let i = 2; i <= n; i++) {
        cur = nums[i] === nums[i - 1] ? cur + 1 : 1;
        if (cur > ans) ans = cur;
      }
      return String(ans);
    }
  },
  {
    id: 'B2098',
    title: '整数去重',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '去重', '佛大高频'],
    description: '给定含有 $n$ 个整数的序列，要求对这个序列进行去重操作：对于序列中的每个数，只保留它**第一次**出现的位置，删除后面所有重复出现的相同数字，并按原顺序输出。',
    inputFormat: '第一行一个正整数 $n$（$1 \\le n \\le 20000$）。\n第二行 $n$ 个整数（均在 $10 \\sim 100$ 之间），用空格隔开。',
    outputFormat: '一行若干个整数，按原首次出现顺序输出去重后的结果，用空格隔开。',
    samples: [{ input: '5\n10 12 93 12 75', output: '10 12 93 75' }],
    hint: '开一个布尔标记数组 `seen[105]`：每读入一个数 `x`，如果 `!seen[x]` 就标记 `seen[x] = true` 并加入结果输出。',
    solution: {
      approach: '使用布尔数组记录每个值是否已出现过，首次出现时输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; cin >> n;
    bool seen[105] = {};
    bool first = true;
    for (int i = 0; i < n; i++) {
        int x; cin >> x;
        if (!seen[x]) {
            seen[x] = true;
            if (!first) cout << " ";
            cout << x;
            first = false;
        }
    }
    cout << "\\n";
    return 0;
}`,
      python: `import sys
d = list(map(int, sys.stdin.read().split()))
seen = set()
res = []
for x in d[1:1+d[0]]:
    if x not in seen:
        seen.add(x)
        res.append(x)
print(*res)`
    },
    genInputs: () => {
      const rng = seededRng(2098);
      const cases = ['5\n10 12 93 12 75', '1\n50', '6\n20 20 20 20 20 20', '5\n100 99 98 99 100'];
      for (const n of [20, 100, 500, 2000, 5000, 10000]) {
        cases.push(`${n}\n${Array.from({ length: n }, () => randInt(rng, 10, 100)).join(' ')}`);
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const seen = new Set();
      const res = [];
      for (const x of nums.slice(1, 1 + nums[0])) {
        if (!seen.has(x)) {
          seen.add(x);
          res.push(x);
        }
      }
      return res.join(' ');
    }
  },
  {
    id: 'B2099',
    title: '矩阵交换行',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '矩阵'],
    description: '给定一个 $5 \\times 5$ 的整数矩阵，再给出两个行号 $m$ 和 $n$（$1 \\le m, n \\le 5$），请将矩阵的第 $m$ 行和第 $n$ 行整行交换，并输出交换后的新矩阵。',
    inputFormat: '前 $5$ 行，每行 $5$ 个整数。\n第 $6$ 行两个整数 $m, n$（$1 \\le m, n \\le 5$）。',
    outputFormat: '输出 $5$ 行，每行 $5$ 个整数，为交换后的矩阵，同行元素用单个空格隔开。',
    samples: [{ input: '1 2 2 1 2\n5 6 7 8 3\n9 3 0 5 3\n7 2 1 4 6\n3 0 8 2 4\n1 5', output: '3 0 8 2 4\n5 6 7 8 3\n9 3 0 5 3\n7 2 1 4 6\n1 2 2 1 2' }],
    hint: '使用 1-based 下标存矩阵 `a[6][6]`，循环列 `j = 1..5` 执行 `swap(a[m][j], a[n][j])` 即可。',
    solution: {
      approach: '读入 5x5 矩阵与行号 `m, n`，逐列交换两行元素后输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int a[6][6];
    for (int i = 1; i <= 5; i++)
        for (int j = 1; j <= 5; j++) cin >> a[i][j];
    int m, n; cin >> m >> n;
    for (int j = 1; j <= 5; j++) swap(a[m][j], a[n][j]);
    for (int i = 1; i <= 5; i++) {
        for (int j = 1; j <= 5; j++) cout << (j > 1 ? " " : "") << a[i][j];
        cout << "\\n";
    }
    return 0;
}`,
      python: `mat = [list(map(int, input().split())) for _ in range(5)]
m, n = map(int, input().split())
mat[m - 1], mat[n - 1] = mat[n - 1], mat[m - 1]
for row in mat:
    print(*row)`
    },
    genInputs: () => {
      const rng = seededRng(2099);
      const cases = ['1 2 2 1 2\n5 6 7 8 3\n9 3 0 5 3\n7 2 1 4 6\n3 0 8 2 4\n1 5'];
      for (const [m, n] of [[1, 1], [2, 4], [3, 5], [1, 2], [4, 5], [2, 3], [5, 1], [3, 3], [4, 2]]) {
        const rows = [];
        for (let i = 0; i < 5; i++) rows.push(Array.from({ length: 5 }, () => randInt(rng, -50, 50)).join(' '));
        rows.push(`${m} ${n}`);
        cases.push(rows.join('\n'));
      }
      return cases;
    },
    solve: (inp) => {
      const nums = inp.trim().split(/\s+/).map(Number);
      const mat = [];
      for (let i = 0; i < 5; i++) mat.push(nums.slice(i * 5, i * 5 + 5));
      const m = nums[25] - 1, n = nums[26] - 1;
      [mat[m], mat[n]] = [mat[n], mat[m]];
      return mat.map((r) => r.join(' ')).join('\n');
    }
  },
  {
    id: 'B2100',
    title: '同行列对角线的格',
    listId: 'list-6',
    difficulty: '入门',
    tags: ['数组', '矩阵', '模拟'],
    description: '输入三个自然数 $N, i, j$（$1 \\le i, j \\le N \\le 10$），表示在 $N \\times N$ 棋盘上的第 $i$ 行第 $j$ 列格子。请分 $4$ 行依次输出：\n1. 与 $(i, j)$ **同一行**的所有格子（从左到右）；\n2. 与 $(i, j)$ **同一列**的所有格子（从上到下）；\n3. 与 $(i, j)$ 在同一条**左上到右下对角线**上的所有格子（按行号从小到大）；\n4. 与 $(i, j)$ 在同一条**左下到右上对角线**上的所有格子（按行号从大到小）。\n\n每个格子输出格式为 `(行,列)`（不含内部空格），同行相邻格子用一个空格隔开。',
    inputFormat: '一行三个正整数 $N, i, j$（$1 \\le N \\le 10$，$1 \\le i, j \\le N$）。',
    outputFormat: '共 $4$ 行，按上述顺序输出对应格子的坐标列表。',
    samples: [{ input: '4 2 3', output: '(2,1) (2,2) (2,3) (2,4)\n(1,3) (2,3) (3,3) (4,3)\n(1,2) (2,3) (3,4)\n(4,1) (3,2) (2,3) (1,4)' }],
    hint: '左上到右下对角线满足 `r - c == i - j`（从 `r = 1` 到 `N` 遍历）；左下到右上对角线满足 `r + c == i + j`（从 `r = N` 到 `1` 遍历）。',
    solution: {
      approach: '分别按行、列、主对角线（`r - c == i - j`）和副对角线（`r + c == i + j`）规则枚举并格式化输出。',
      cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n, r0, c0;
    cin >> n >> r0 >> c0;
    auto printList = [](const vector<pair<int,int>> &v) {
        for (size_t k = 0; k < v.size(); k++) {
            if (k) cout << " ";
            cout << "(" << v[k].first << "," << v[k].second << ")";
        }
        cout << "\\n";
    };
    vector<pair<int,int>> l1, l2, l3, l4;
    for (int c = 1; c <= n; c++) l1.push_back({r0, c});
    for (int r = 1; r <= n; r++) l2.push_back({r, c0});
    for (int r = 1; r <= n; r++) {
        int c = r - (r0 - c0);
        if (c >= 1 && c <= n) l3.push_back({r, c});
    }
    for (int r = n; r >= 1; r--) {
        int c = (r0 + c0) - r;
        if (c >= 1 && c <= n) l4.push_back({r, c});
    }
    printList(l1); printList(l2); printList(l3); printList(l4);
    return 0;
}`,
      python: `n, r0, c0 = map(int, input().split())
fmt = lambda lst: " ".join(f"({r},{c})" for r, c in lst)
print(fmt([(r0, c) for c in range(1, n + 1)]))
print(fmt([(r, c0) for r in range(1, n + 1)]))
print(fmt([(r, r - r0 + c0) for r in range(1, n + 1) if 1 <= r - r0 + c0 <= n]))
print(fmt([(r, r0 + c0 - r) for r in range(n, 0, -1) if 1 <= r0 + c0 - r <= n]))`
    },
    genInputs: () => ['4 2 3', '1 1 1', '3 1 1', '3 3 3', '4 4 1', '5 3 3', '6 2 5', '8 4 6', '10 5 5', '10 1 10'],
    solve: (inp) => {
      const [n, r0, c0] = inp.trim().split(/\s+/).map(Number);
      const fmt = (arr) => arr.map(([r, c]) => `(${r},${c})`).join(' ');
      const l1 = [], l2 = [], l3 = [], l4 = [];
      for (let c = 1; c <= n; c++) l1.push([r0, c]);
      for (let r = 1; r <= n; r++) l2.push([r, c0]);
      for (let r = 1; r <= n; r++) {
        const c = r - r0 + c0;
        if (c >= 1 && c <= n) l3.push([r, c]);
      }
      for (let r = n; r >= 1; r--) {
        const c = r0 + c0 - r;
        if (c >= 1 && c <= n) l4.push([r, c]);
      }
      return [l1, l2, l3, l4].map(fmt).join('\n');
    }
  }
];

// Fix B2084 testcases so EVERY input is guaranteed to be a product of two distinct primes!
const p2084 = PROBLEMS_B2076_B2100.find((p) => p.id === 'B2084');
p2084.genInputs = () => [
  '21',          // 3 * 7
  '6',           // 2 * 3
  '15',          // 3 * 5
  '35',          // 5 * 7
  '77',          // 7 * 11
  '143',         // 11 * 13
  '10403',       // 101 * 103
  '1005973',     // 997 * 1009
  '1999999874',  // 2 * 999999937
  '1000380029'   // 31627 * 31631 (let's verify primality below!)
];
// Use verified distinct prime pairs: 31607 * 31627 = 999634589
p2084.genInputs = () => [
  String(3 * 7),
  String(2 * 3),
  String(3 * 5),
  String(5 * 7),
  String(7 * 11),
  String(11 * 13),
  String(101 * 103),
  String(997 * 1009),
  String(2 * 999999937),
  String(10007 * 10009)
];

module.exports = PROBLEMS_B2076_B2100;
