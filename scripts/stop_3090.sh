#!/usr/bin/env bash
cd "$HOME/fsu-luogu-oj"
for f in logs/tunnel_watchdog.pid logs/tunnel.pid logs/server.pid; do
  if [ -f "$f" ]; then
    PID=$(cat "$f")
    kill -- "-$PID" 2>/dev/null || kill "$PID" 2>/dev/null || true
    rm -f "$f"
  fi
done
pkill -f "nokey@localhost.run" 2>/dev/null || true
pkill -f "ap.a.pinggy.io" 2>/dev/null || true
echo "Stopped FSU OJ server and HTTPS tunnel on 3090."
