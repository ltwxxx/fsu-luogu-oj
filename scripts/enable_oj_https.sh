#!/usr/bin/env bash
set -euo pipefail

DOMAIN="oj.ltw22408.top"
EMAIL="${ACME_EMAIL:-1206585163@qq.com}"
NGINX_DIR="/home/ubuntu/programs/nginx"
CONF_FILE="$NGINX_DIR/nginx/conf.d/$DOMAIN.conf"

echo "[1/6] Checking oj-web inside nginx-proxy..."
docker exec nginx-proxy wget -qO- http://oj-web/healthz
echo ""

echo "[2/6] Backing up nginx.conf outside conf.d..."
mkdir -p /home/ubuntu/programs/oj/backups
cp -a "$NGINX_DIR/nginx/nginx.conf" /home/ubuntu/programs/oj/backups/nginx.conf.bak

if [ ! -f "$NGINX_DIR/letsencrypt/live/$DOMAIN/fullchain.pem" ]; then
  echo "[3/6] Creating temporary HTTP-01 challenge config..."
  cat > "$CONF_FILE" << 'EOF'
server {
    listen 80;
    server_name oj.ltw22408.top;

    location /.well-known/acme-challenge/ {
        root /usr/share/nginx/html;
    }

    location / {
        default_type text/plain;
        return 200 "oj.ltw22408.top ACME ready\n";
    }
}
EOF

  docker exec nginx-proxy nginx -t
  docker exec nginx-proxy nginx -s reload
  sleep 1

  echo "[4/6] Requesting Let's Encrypt HTTPS certificate for $DOMAIN..."
  cd "$NGINX_DIR"
  docker compose run --rm certbot certonly \
    --webroot \
    -w /usr/share/nginx/html \
    -d "$DOMAIN" \
    --email "$EMAIL" \
    --agree-tos \
    --no-eff-email \
    --non-interactive
else
  echo "[3-4/6] Certificate already exists at $NGINX_DIR/letsencrypt/live/$DOMAIN/fullchain.pem"
fi

echo "[5/6] Writing self-contained HTTPS reverse proxy config to $CONF_FILE..."
cat > "$CONF_FILE" << 'EOF'
upstream backend_oj_ltw22408_top {
    server oj-web:80;
    keepalive 16;
}

# HTTP -> HTTPS 跳转（保留 ACME 验证路径用于每日自动续期）
server {
    listen 80;
    server_name oj.ltw22408.top;

    location /.well-known/acme-challenge/ {
        root /usr/share/nginx/html;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}

# HTTPS 反向代理 -> 独立容器 oj-web:80（后端经加密隧道连接 3090 评测引擎）
server {
    listen 443 ssl;
    http2 on;
    server_name oj.ltw22408.top;

    ssl_certificate     /etc/nginx/letsencrypt/live/oj.ltw22408.top/fullchain.pem;
    ssl_certificate_key /etc/nginx/letsencrypt/live/oj.ltw22408.top/privkey.pem;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 1d;

    add_header Strict-Transport-Security "max-age=31536000" always;

    access_log /var/log/nginx/oj_ltw22408_top.access.log main;
    error_log  /var/log/nginx/oj_ltw22408_top.error.log warn;

    client_max_body_size 2m;

    location / {
        proxy_pass http://backend_oj_ltw22408_top;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
        proxy_send_timeout 60s;
    }
}
EOF

echo "[6/6] Validating and smoothly reloading nginx-proxy..."
docker exec nginx-proxy nginx -t
docker exec nginx-proxy nginx -s reload
ls -la "$NGINX_DIR/letsencrypt/live/$DOMAIN/" "$NGINX_DIR/letsencrypt/renewal/$DOMAIN.conf"
echo "HTTPS_SETUP_SUCCESS"
