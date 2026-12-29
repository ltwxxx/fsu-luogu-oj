#!/usr/bin/env bash
set -e
cd "$HOME/fsu-luogu-oj"
mkdir -p logs

if [ -f logs/gz_tunnel.pid ]; then
  PID=$(cat logs/gz_tunnel.pid)
  kill -- "-$PID" 2>/dev/null || kill "$PID" 2>/dev/null || true
  rm -f logs/gz_tunnel.pid
fi
pkill -f "id_oj_gz_tunnel" 2>/dev/null || true
sleep 1

cat > logs/run_gz_tunnel.sh << 'WEOF'
#!/usr/bin/env bash
unset http_proxy https_proxy HTTP_PROXY HTTPS_PROXY
while true; do
  ssh -N -T \
    -i "$HOME/.ssh/id_oj_gz_tunnel" \
    -o StrictHostKeyChecking=accept-new \
    -o BatchMode=yes \
    -o ServerAliveInterval=15 \
    -o ServerAliveCountMax=3 \
    -o ExitOnForwardFailure=yes \
    -o ConnectTimeout=10 \
    -R 127.0.0.1:8091:127.0.0.1:7860 \
    -R 127.0.0.1:8092:127.0.0.1:2242 \
    ubuntu@42.193.187.46 >> "$HOME/fsu-luogu-oj/logs/gz_tunnel.log" 2>&1 || true
  sleep 2
done
WEOF
chmod +x logs/run_gz_tunnel.sh

nohup setsid "$HOME/fsu-luogu-oj/logs/run_gz_tunnel.sh" </dev/null >/dev/null 2>&1 &
echo $! > logs/gz_tunnel.pid
echo "GZ_TUNNEL_WATCHDOG_PID=$(cat logs/gz_tunnel.pid)"
