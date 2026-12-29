# Codex 交接文档 · 佛山大学复试机试模拟平台（fsu-luogu-oj）

> 本文件用于将项目完整交接给 Codex（或其他 Coding Agent）继续开发、运维与迭代。
> **安全约定**：本文档及代码仓库中不包含任何密码、私钥或证书私钥；SSH 认证均依赖本机及服务器已配置的公钥。

---

## 1. 当前线上状态与访问入口

- **正式公网地址**：`https://oj.ltw22408.top`（Let's Encrypt HTTPS，HTTP 自动 301 跳转，每日 03:00 自动续期）
- **健康检查**：`GET https://oj.ltw22408.top/healthz`
- **本地项目路径**：`/Users/haoxiongdi/Desktop/文档/汇报与演示/fsu-luogu-oj`
- **GitHub 公开仓库**：`https://github.com/ltwxxx/fsu-luogu-oj`
- **当前已实现能力**：
  - 完整内置洛谷入门题库 **`B2001`–`B2100` 共 100 题 × 10 组真实测试点（1,000 组 `.in`/`.out`）**，含可折叠解题思路与 C++17 / Python 3 参考代码，全部回归实测 100/100 AC。
  - **7 种编程语言真实编译评测**：`C++17 (GCC)`、`C++20 (GCC)`、`C++14 (GCC)`、`C (GCC 11)`（均支持 O2 开关）、`Python 3`、`JavaScript (Node.js)`、`Java (OpenJDK 17)`。
  - **50 人同场模拟赛**：注册/登录（首个注册账号自动成为 `admin`，其余为 `student`）、个人 AC 进度与模拟赛数据隔离、跨用户源代码隐私保护、过题排行榜（`#/ranklist`）、7 个题单、3 套限时 IOI 模拟赛、在线自测与独立 IDE、4 路并发评测、100 个等待位。50 人实测详见第 4 节。
  - **独立管理员后台系统（`#/admin`）**：严格校验服务端 `role === 'admin'`，包含 6 个模块——概览与系统设置（3090 节点 CPU/内存/评测池监控、全站顶部公告、自助注册开关、考试防剧透隐藏题解开关、他人源码隐私开关）、考生管理（搜索筛选、单个创建、批量导入考生、改角色、禁用/启用、重置密码、清空进度、删除）、题库与测试点管理（在线编辑任意题目与 `.in`/`.out` 测试点、新建题目、JSON 批量导入、删除自定义题）、模拟赛管理（新建/删除试卷、全员场次监控与强制交卷）、提交审计（查阅任意考生代码、重测、删除）、操作审计日志，以及成绩 CSV（UTF-8 BOM）导出与脱敏 JSON 数据备份。
  - **性能优化**：后端提供 Gzip、静态资源内存缓存和 ETag。首屏通过 `/api/bootstrap` 获取题目列表，浏览器本地筛选和搜索，题目详情首次打开时加载并在本页缓存。仅进入后台才加载管理脚本。旧版 `?full=1` 仍可用于测试。

---

## 2. 双机生产架构（请务必先看红线）

```text
用户浏览器
  │ HTTPS (443)
  ▼
广州腾讯云轻量服务器 42.193.187.46 (ubuntu@42.193.187.46:22)
  ├─ nginx-proxy (共享网关，监听宿主机 80/443)
  │    └─ /home/ubuntu/programs/nginx/nginx/conf.d/oj.ltw22408.top.conf
  │         └─ proxy_pass http://oj-web:80
  ├─ /home/ubuntu/programs/oj/compose.yaml (独立 Compose 项目 name: oj)
  │    ├─ oj-web (nginx:1.25-alpine, 加入 nginx_proxy-net, 转发 -> 172.19.0.1:8090)
  │    └─ oj-relay (nginx:1.25-alpine, network_mode: host, 仅监听内网网桥 172.19.0.1:8090 -> 127.0.0.1:8091)
  ▲
  │ 3090 主动发起的受限加密 SSH 反向隧道：
  │   -R 127.0.0.1:8091:127.0.0.1:7860 (OJ 后端)
  │   -R 127.0.0.1:8092:127.0.0.1:2242 (3090 SSH 跳板，仅限广州机本机回环可见)
  │
3090 评测计算服务器 (经广州跳板登录：ssh -J ubuntu@42.193.187.46 -p 8092 haoxiongdi@127.0.0.1)
  ├─ 宿主机名：LAPTOP-S1TQ0FB8，Ubuntu 24.04，12 核 CPU，无 sudo，SSHD 监听 127.0.0.1:2242
  ├─ ~/fsu-luogu-oj (Node.js 22 后端 + 7 语言编译器 + 1000 组测试点 + 持久化数据)
  │    └─ 监听 0.0.0.0:7860 (JUDGE_CONCURRENCY=4)
  ├─ ~/fsu-luogu-oj/.tools/env/bin (micromamba 用户态工具链: gcc/g++ 16.2, node 22, openjdk 17)
  └─ ~/fsu-luogu-oj/scripts/start_gz_tunnel.sh (使用专用受限密钥 ~/.ssh/id_oj_gz_tunnel 自动重连)
```

### 生产环境红线（严禁触碰）
1. **广州服务器 `42.193.187.46`**：
   - 系统盘 50 GB 已用 **94%（仅剩 2.9 GB）**，可用内存约 **960 MiB**。**不要在广州机拉取大镜像或编译重型后端**，保持仅运行极轻量转发网关。
   - 必须保留且**不得改动**以下已有服务和配置：
     - 博客 `www.ltw22408.top` / `ltw22408.top`（容器 `ltw-homepage-1`，端口 `8088`，目录 `/home/ubuntu/programs/homepage/ltw/`，含 `/api/guestbook` 与 `/app/instance` 数据卷）
     - `qiyueran.ltw22408.top`（端口 `8081`）
     - `hackathon.ai4sci.ltw22408.top`（端口 `8080`）
     - `/home/ubuntu/programs/nginx/nginx/nginx.conf` 主配置文件（`oj.ltw22408.top.conf` 已自包含 `upstream`，不要改主文件；备份位于 `/home/ubuntu/programs/oj/backups/nginx.conf.bak`）
     - 不得占用宿主机 `80`、`443`、`8088`、`8080`、`8081` 端口。
2. **3090 服务器（经广州跳板：`ssh -J ubuntu@42.193.187.46 -p 8092 haoxiongdi@127.0.0.1`）**：
   - 旧的外部临时入口 `101.34.207.211:8579` 已弃用，统一改走广州机 `127.0.0.1:8092 → 3090:127.0.0.1:2242` 跳板。
   - `haoxiongdi` 无免密 `sudo`，工具链均安装在 `~/fsu-luogu-oj/.tools/env/bin`。
   - 编译并运行 C++ 程序时必须导出 `LD_LIBRARY_PATH="$HOME/fsu-luogu-oj/.tools/env/lib:${LD_LIBRARY_PATH:-}"`（否则找不到 conda-forge 的 `libstdc++.so.6`）。
   - 该机 SSHD 配置了 `AllowTcpForwarding no`，因此不能从外部 `ssh -L` 转发进来；外连广州机反向隧道工作正常。
   - **切勿在未备份的情况下删除 `~/fsu-luogu-oj/data/store/users.json`、`submissions.json`、`mock_sessions.json`、`settings.json`、`audit_logs.json`、`.auth_secret`**（包含线上真实考生账号、平台配置、审计日志与做题记录）。

---

## 3. 代码目录与核心模块

```text
fsu-luogu-oj/
├── server/
│   ├── index.js          # 零外部依赖 HTTP 服务、Gzip、静态内存缓存、4 路并发评测池、鉴权与限流
│   ├── admin.js          # 管理员后台 API 路由 (/api/admin/*)，严格强制 role === 'admin' 权限校验
│   ├── store.js          # 用户认证 (scrypt + HMAC-SHA256)、原子 JSON 持久化、系统设置、操作日志、排行榜、题目与模拟赛存储
│   └── judge.js          # 7 语言编译执行引擎、标准与浮点 Special Judge、连续 3 次 TLE 快跳保护
├── judge/
│   ├── runner.c          # POSIX C 子进程沙箱计量器（wall/cpu ms、maxRssKb、RLIMIT_FSIZE/CORE/NOFILE/CPU、进程组强杀）
│   └── include/bits/stdc++.h  # 仅 macOS Apple Clang 兼容用；Linux 使用系统/GCC 原生 <bits/stdc++.h>
├── public/
│   ├── index.html        # SPA 外壳、全站公告条与登录/注册弹窗
│   ├── styles.css        # 前端视觉体系（难度色标、5×2 彩色测试点矩阵、排行榜、管理员后台、响应式）
│   ├── admin.js          # 管理员后台独立前端模块 (#/admin，6 大管理视图与权限门禁)
│   └── app.js            # 哈希路由、离线 LaTeX 数学渲染、代码编辑器、0ms 本地题库筛选、鉴权与排行榜
├── scripts/
│   ├── b2001_b2025.js ~ b2076_b2100.js  # B2001–B2100 100 题定义、参考代码与确定性测试点生成器
│   ├── generate_bank.js  # 生成 data/problems/B2001..B2100（1000 组 .in/.out）及题单/模拟卷配置
│   ├── verify_bank.js    # 全量回归：用真实评测引擎验证全部 100 题 C++17 + Python 3 均 100 AC
│   ├── check_capacity.js   # 50 人隔离测试，在临时目录生成题库与模拟账号
│   ├── loadtest_20users.js  # 20 人同时注册 + 并发混合语言提交 + 源码隔离 + 排行榜压测脚本
│   ├── start_3090.sh     # 3090 启停 OJ 后端脚本（监听 0.0.0.0:7860，4 路并发）
│   ├── stop_3090.sh      # 3090 停止服务脚本
│   ├── start_gz_tunnel.sh   # 3090 -> 42.193.187.46 加密反向隧道守护脚本
│   └── enable_oj_https.sh   # 广州机 Nginx 站点配置与 Certbot HTTPS 签发脚本
├── Dockerfile / render.yaml # 备用的纯 Docker 独立部署方案（若未来迁至独立大盘云服务器可直接用）
└── data/
    ├── problems/B2001..B2100/  # meta.json + testdata/1.in..10.out（由 generate_bank.js 生成，已 gitignore）
    └── store/                  # training_lists.json、mock_exams.json（线上另有 users.json、history.sqlite 及 WAL 文件等）
```

---

## 4. 高频开发与发版工作流

#### 50 人验收与数据维护

- Mac 只保留源码、生成脚本和文档。仅在 3090 生成题库、运行服务和容量测试，不要向线上同步本机的 `data/`。使用 3090 已安装的 Node 22.24，需支持 `node:sqlite`。
- 生产服务单实例运行。浏览器调用 `POST /api/submit?async=1`，数据库提交后返回 HTTP 202 和 `recordId`。用 `GET /api/submissions/:id/status` 查看队列位置和进度，结束后通过原详情接口取结果。旧客户端仍可同步提交。每人最多 2 份未完成的正式提交，超过返回 429。自测和重测共用工作线程，队列达到 50 时暂停接收这两类任务。
- 截止前已被服务器接收的模拟赛提交，即使结果在交卷后返回也计分。重启时按编号恢复未完成的正式提交。交卷后有未完成的任务时，应等待评测完成再导出最终成绩。同一公网 IP 每分钟限 60 次注册和 120 次登录，建议考前预建账号。
- `data/store/history.sqlite` 存放提交和模拟赛场次，首次启动事务导入已有 `submissions.json` 和 `mock_sessions.json`，原文件保留且不再更新。用户、题单、试卷、设置等仍使用原文件。提交和场次没有 3,000 / 500 条自动截断。不要删除数据库或运行中的 `-wal`、`-shm` 文件。备份时用 SQLite 在线备份接口，或服务完全停止后备份整个 `data/store/`。老版 JSON 不包含迁移后的新增成绩，禁止直接用旧 JSON 覆盖新数据。
- 复测只在空闲的 3090 上运行。使用 `scripts/start_3090.sh` 中的 PATH 和 LD_LIBRARY_PATH，在项目根目录执行 `node scripts/check_capacity.js`。脚本复制代码和 runner，使用独立临时目录、回环端口及随机测试账号，退出后清理。不要将旧版 `loadtest_20users.js` 指向生产实例。
- 2026-12-29 两轮独立测试均为 50 人同场、4 份 IDE 自测在先、50 份 B2085 C++17 O2 参考解同时提交并在评分前交卷。全部取得记录号分别用时 0.485 秒、0.406 秒，全批完成含轮询分别为 34.422 秒、33.524 秒。两轮均有 50 份满分并正确计入模拟赛。数据仅反映 3090 上独立实例的这项负载，未含公网耗时。

### 4.1 修改后端或前端并发布到线上（最常用）
在本地 `/Users/haoxiongdi/Desktop/文档/汇报与演示/fsu-luogu-oj` 修改代码后，通过广州跳板同步到 3090 并重启：

```bash
# 1. 同步改动的文件到 3090
scp -o ProxyJump=ubuntu@42.193.187.46 -P 8092 server/*.js haoxiongdi@127.0.0.1:~/fsu-luogu-oj/server/
scp -o ProxyJump=ubuntu@42.193.187.46 -P 8092 public/* haoxiongdi@127.0.0.1:~/fsu-luogu-oj/public/

# 2. 若修改了 judge/runner.c，需在 3090 上重新编译
# scp -o ProxyJump=ubuntu@42.193.187.46 -P 8092 judge/runner.c haoxiongdi@127.0.0.1:~/fsu-luogu-oj/judge/
# ssh -J ubuntu@42.193.187.46 -p 8092 haoxiongdi@127.0.0.1 'export PATH=$HOME/fsu-luogu-oj/.tools/env/bin:$PATH && cd ~/fsu-luogu-oj && gcc -O2 -Wall -Wextra judge/runner.c -o judge/runner'

# 3. 若修改了题库脚本，同步后在 3090 重新生成测试数据
# scp -o ProxyJump=ubuntu@42.193.187.46 -P 8092 scripts/b2*.js scripts/generate_bank.js haoxiongdi@127.0.0.1:~/fsu-luogu-oj/scripts/
# ssh -J ubuntu@42.193.187.46 -p 8092 haoxiongdi@127.0.0.1 'export PATH=$HOME/fsu-luogu-oj/.tools/env/bin:$PATH && cd ~/fsu-luogu-oj && node scripts/generate_bank.js'

# 4. 重启 3090 OJ 服务（不影响隧道）
ssh -J ubuntu@42.193.187.46 -p 8092 haoxiongdi@127.0.0.1 '~/fsu-luogu-oj/scripts/start_3090.sh'
```

### 4.2 故障排查与线上验收
```bash
# 检查 3090 本地服务与隧道守护进程（经广州跳板直连）
ssh -J ubuntu@42.193.187.46 -p 8092 haoxiongdi@127.0.0.1 'curl -fsS http://127.0.0.1:7860/healthz; echo ""; tail -n 20 ~/fsu-luogu-oj/logs/server.log ~/fsu-luogu-oj/logs/gz_tunnel.log'

# 若直接在广州服务器上连 3090：
# ssh -p 8092 haoxiongdi@127.0.0.1

# 检查广州机网关与 Nginx 状态
ssh ubuntu@42.193.187.46 'docker ps --format "table {{.Names}}\t{{.Status}}" && docker exec nginx-proxy wget -qO- http://oj-web/healthz && echo ""'

# 外网端到端验收（新站 + 原博客 + 留言板）
for url in https://oj.ltw22408.top/healthz https://oj.ltw22408.top/ https://www.ltw22408.top/ https://www.ltw22408.top/api/guestbook; do
  curl -sS --max-time 15 -o /dev/null -w '%{http_code} %{time_total}s %{url_effective}\n' "$url"
done
```

### 4.3 紧急回滚（零影响博客）
```bash
ssh ubuntu@42.193.187.46 'rm -f /home/ubuntu/programs/nginx/nginx/conf.d/oj.ltw22408.top.conf && docker exec nginx-proxy nginx -t && docker exec nginx-proxy nginx -s reload && cd /home/ubuntu/programs/oj && docker compose down'
```

---

## 5. 后续建议迭代方向（供 Codex 接着开发）

1. **题库扩充**：继续补充洛谷 `B2101`–`B2148`（字符串、函数、结构体、递归专题）及佛山大学历年复试高频题（如 BFS 迷宫、岛屿数量、结构体多关键字排序、括号栈、进制转换），并补充更多套限时模拟赛卷。
2. **管理员后台后续扩展**：目前已上线完整后台系统（`#/admin`）；后续可按需增加 ZIP 压缩包测试点上传、题目级查重对比、或按模拟赛维度单独导出 Excel 成绩表。
3. **代码编辑器体验升级**：接入离线打包的 CodeMirror 6（支持 C++/Python/Java/JS 语法高亮、括号自动补全与折叠），保持零外部 CDN 依赖。
4. **评测进度**：当前按记录号轮询，后续可评估 SSE 推送。
5. **定时备份**：在 3090 配置 SQLite 在线备份并保留其他数据文件，定期验证恢复流程。
6. **评测进程进一步隔离**：若后续在 3090 上具备 `sudo` / Docker 权限，可将 3090 侧改为 Docker 容器或 `bubblewrap` / `nsjail` 沙箱执行用户代码。
