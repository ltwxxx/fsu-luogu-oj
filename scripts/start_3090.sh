#!/usr/bin/env bash
# 3090 服务器启动脚本（20人多人并发版，监听 0.0.0.0:7860，4路并发评测池）
set -e
cd "$HOME/fsu-luogu-oj"
mkdir -p logs

export PATH="$HOME/fsu-luogu-oj/.tools/env/bin:$HOME/fsu-luogu-oj/.tools/bin:$PATH"
export LD_LIBRARY_PATH="$HOME/fsu-luogu-oj/.tools/env/lib:${LD_LIBRARY_PATH:-}"
export HOST=0.0.0.0
export PORT=7860
export JUDGE_CONCURRENCY=4

if [ -f logs/server.pid ]; then
  kill "$(cat logs/server.pid)" 2>/dev/null || true
  rm -f logs/server.pid
fi
sleep 0.5

nohup setsid node server/index.js </dev/null > logs/server.log 2>&1 &
echo $! > logs/server.pid

for i in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:7860/healthz >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done

echo "SERVER_PID=$(cat logs/server.pid)"
cat logs/server.log
