#!/usr/bin/env bash
set -Eeuo pipefail

DOMAIN="mohammadpompnetpanel.paroond.ir"
UPSTREAM="127.0.0.1:8000"
CERT="/etc/letsencrypt/live/${DOMAIN}/fullchain.pem"
KEY="/etc/letsencrypt/live/${DOMAIN}/privkey.pem"
CONF="/etc/nginx/conf.d/pompnet-pasarguard-bridge-8443.conf"

if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: run this script as root: sudo bash ..."
  exit 1
fi

command -v nginx >/dev/null || { echo "ERROR: nginx is not installed"; exit 1; }
systemctl is-active --quiet nginx || { echo "ERROR: nginx is not active"; exit 1; }
[[ -s "$CERT" && -s "$KEY" ]] || {
  echo "ERROR: TLS certificate files were not found:"
  echo "  $CERT"
  echo "  $KEY"
  exit 1
}

if ss -ltn 2>/dev/null | awk '{print $4}' | grep -Eq '(^|:)8443$'; then
  echo "ERROR: TCP port 8443 is already in use. No changes were made."
  exit 1
fi

UPSTREAM_CODE="$(curl --max-time 5 -sS -o /dev/null -w '%{http_code}' "http://${UPSTREAM}/api/system/resources" || true)"
case "$UPSTREAM_CODE" in
  200|401|403) ;;
  *)
    echo "ERROR: PasarGuard upstream did not answer as expected (HTTP $UPSTREAM_CODE)."
    echo "Expected HTTP 200, 401 or 403 from $UPSTREAM."
    exit 1
    ;;
esac

if [[ -f "$CONF" ]]; then
  cp -a "$CONF" "${CONF}.backup.$(date +%Y%m%d%H%M%S)"
fi

cat > "$CONF" <<NGINX
server {
    listen 8443 ssl;
    server_name ${DOMAIN};

    ssl_certificate ${CERT};
    ssl_certificate_key ${KEY};
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:PasarGuardTLS:10m;
    ssl_session_timeout 10m;

    client_max_body_size 10m;

    location ^~ /api/ {
        proxy_pass http://${UPSTREAM};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_connect_timeout 10s;
        proxy_read_timeout 60s;
        proxy_send_timeout 60s;
        proxy_buffering off;
    }

    location ^~ /sub/ {
        proxy_pass http://${UPSTREAM};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_read_timeout 60s;
        proxy_buffering off;
    }

    location = /health {
        proxy_pass http://${UPSTREAM}/health;
        proxy_set_header Host \$host;
    }

    location / {
        return 404;
    }
}
NGINX

if ! nginx -t; then
  rm -f "$CONF"
  echo "ERROR: nginx validation failed; new bridge config was removed."
  exit 1
fi

systemctl reload nginx
sleep 1
BRIDGE_CODE="$(curl --max-time 8 -k -sS -o /dev/null -w '%{http_code}' --resolve "${DOMAIN}:8443:127.0.0.1" "https://${DOMAIN}:8443/api/system/resources" || true)"
case "$BRIDGE_CODE" in
  200|401|403)
    echo "POMP_NET_PASARGUARD_BRIDGE=READY"
    echo "LOCAL_BRIDGE_HTTP=$BRIDGE_CODE"
    echo "BRIDGE=https://${DOMAIN}:8443"
    echo "Next: ensure Cloudflare DNS is proxied and permit Cloudflare IP ranges to reach TCP 8443."
    ;;
  *)
    echo "ERROR: nginx reloaded, but bridge probe returned HTTP $BRIDGE_CODE."
    echo "Check: journalctl -u nginx -n 50 --no-pager"
    exit 1
    ;;
esac
