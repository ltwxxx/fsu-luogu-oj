#!/usr/bin/env bash
set -e
cd "$HOME/fsu-luogu-oj"
mkdir -p logs

export PATH="$HOME/fsu-luogu-oj/.tools/env/bin:$HOME/fsu-luogu-oj/.tools/bin:$PATH"
export LD_LIBRARY_PATH="$HOME/fsu-luogu-oj/.tools/env/lib:${LD_LIBRARY_PATH:-}"
export HOST=127.0.0.1
export PORT=7860
export PUBLIC_MODE=1

# Stop existing instances cleanly
for f in logs/tunnel_watchdog.pid logs/tunnel.pid logs/server.pid; do
  if [ -f "$f" ]; then
    PID=$(cat "$f")
    kill -- "-$PID" 2>/dev/null || kill "$PID" 2>/dev/null || true
    rm -f "$f"
  fi
done
pkill -f "nokey@localhost.run" 2>/dev/null || true
sleep 1

# 1. Start FSU Luogu-Style OJ server on 3090 (localhost:7860)
nohup setsid node server/index.js </dev/null > logs/server.log 2>&1 &
echo $! > logs/server.pid

for i in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:7860/healthz >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done

# 2. Start auto-reconnecting free HTTPS tunnel (localhost.run -> *.lhr.life)
cat > logs/run_tunnel.sh << 'TUNEOF'
#!/usr/bin/env bash
cd "$HOME/fsu-luogu-oj"
while true; do
  : > logs/tunnel.log
  ssh -N -T \
    -o StrictHostKeyChecking=no \
    -o UserKnownHostsFile=/dev/null \
    -o ServerAliveInterval=25 \
    -o ServerAliveCountMax=3 \
    -o ExitOnForwardFailure=yes \
    -o ConnectTimeout=10 \
    -R 80:127.0.0.1:7860 nokey@localhost.run >> logs/tunnel.log 2>&1 || true
  sleep 3
done
TUNEOF
chmod +x logs/run_tunnel.sh

# Note: localhost.run prints the URL on stdout when shell isn't suppressed by -N; use -T without -N!
sed -i 's/ssh -N -T/ssh -T/' logs/run_tunnel.sh

nohup setsid logs/run_tunnel.sh </dev/null >/dev/null 2>&1 &
echo $! > logs/tunnel_watchdog.pid

URL=""
for i in $(seq 1 25); do
  URL=$(grep -Eo 'https://[a-z0-9.-]+\.lhr\.life' logs/tunnel.log | head -n 1 || true)
  if [ -n "$URL" ]; then
    echo "$URL" > logs/public_url.txt
    break
  fi
  sleep 1
done

echo "SERVER_PID=$(cat logs/server.pid)"
echo "WATCHDOG_PID=$(cat logs/tunnel_watchdog.pid)"
echo "PUBLIC_URL=$URL"
cat logs/server.log
