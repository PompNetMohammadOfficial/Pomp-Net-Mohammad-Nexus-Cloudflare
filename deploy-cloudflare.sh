#!/usr/bin/env bash
set -Eeuo pipefail

echo "=================================================="
echo "  Pomp Net Mohammad — Cloudflare Workers Deploy   "
echo "=================================================="

for cmd in node npm npx curl jq; do
  command -v "$cmd" >/dev/null 2>&1 || {
    echo "ERROR: Required command '$cmd' is not installed."
    exit 1
  }
done

: "${CLOUDFLARE_API_TOKEN:?ERROR: GitHub Environment secret CLOUDFLARE_API_TOKEN is missing.}"
: "${CLOUDFLARE_ACCOUNT_ID:?ERROR: GitHub Environment secret CLOUDFLARE_ACCOUNT_ID is missing.}"

if ! [[ "$CLOUDFLARE_ACCOUNT_ID" =~ ^[a-fA-F0-9]{32}$ ]]; then
  echo "ERROR: CLOUDFLARE_ACCOUNT_ID must be the 32-character Cloudflare Account ID."
  exit 1
fi

echo "1) Verifying Cloudflare API token and account access..."
WHOAMI_HTTP=$(curl -sS -o /tmp/cf-whoami.json -w '%{http_code}' \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/user/tokens/verify")
if [ "$WHOAMI_HTTP" != "200" ] || [ "$(jq -r '.success // false' /tmp/cf-whoami.json)" != "true" ]; then
  echo "ERROR: Cloudflare rejected the API token (HTTP $WHOAMI_HTTP)."
  jq -r '.errors[]? | "Cloudflare: " + (.code|tostring) + " — " + .message' /tmp/cf-whoami.json || true
  echo "Create a new token with the required Workers and Workers KV permissions."
  exit 1
fi

echo "3) Installing dependencies..."
npm install

echo "4) Type-checking frontend..."
npm run lint

echo "5) Building frontend..."
npm run build

echo "6) Finding or creating the POMPNET_KV namespace..."
KV_LIST_HTTP=$(curl -sS -o /tmp/cf-kv-list.json -w '%{http_code}' \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/storage/kv/namespaces")
if [ "$KV_LIST_HTTP" != "200" ] || [ "$(jq -r '.success // false' /tmp/cf-kv-list.json)" != "true" ]; then
  echo "ERROR: Cannot list Cloudflare KV namespaces (HTTP $KV_LIST_HTTP)."
  jq -r '.errors[]? | "Cloudflare: " + (.code|tostring) + " — " + .message' /tmp/cf-kv-list.json || true
  echo "The token needs Account > Workers KV Storage > Read and Edit."
  exit 1
fi

KV_ID=$(jq -r '.result[]? | select(.title == "POMPNET_KV") | .id' /tmp/cf-kv-list.json | head -n1)
if [ -z "$KV_ID" ]; then
  echo "No existing POMPNET_KV namespace found; creating it once..."
  CREATE_HTTP=$(curl -sS -o /tmp/cf-kv-create.json -w '%{http_code}' \
    -X POST \
    -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
    -H "Content-Type: application/json" \
    --data '{"title":"POMPNET_KV"}' \
    "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/storage/kv/namespaces")
  if [ "$CREATE_HTTP" != "200" ] || [ "$(jq -r '.success // false' /tmp/cf-kv-create.json)" != "true" ]; then
    echo "ERROR: Could not create POMPNET_KV (HTTP $CREATE_HTTP)."
    jq -r '.errors[]? | "Cloudflare: " + (.code|tostring) + " — " + .message' /tmp/cf-kv-create.json || true
    exit 1
  fi
  KV_ID=$(jq -r '.result.id // empty' /tmp/cf-kv-create.json)
fi

if [ -z "$KV_ID" ]; then
  echo "ERROR: Cloudflare did not return a KV namespace ID."
  exit 1
fi

export KV_ID
python3 - <<'PY'
import os, re
from pathlib import Path
p = Path("wrangler.toml")
s = p.read_text()
pattern = r'(?m)(\[\[kv_namespaces\]\]\s*\nbinding\s*=\s*"POMPNET_KV"\s*\nid\s*=\s*")[^"]+(")'
updated, count = re.subn(pattern, lambda m: m.group(1) + os.environ["KV_ID"] + m.group(2), s, count=1)
if count != 1:
    raise SystemExit("ERROR: Could not safely locate the POMPNET_KV binding in wrangler.toml.")
p.write_text(updated)
PY

echo "KV namespace is ready (ID: $KV_ID)."
echo "7) Deploying Worker and static assets..."
npx wrangler deploy 2>&1 | tee /tmp/pompnet-wrangler-deploy.log

WORKER_URL=$(grep -Eo 'https://[a-zA-Z0-9.-]+\.workers\.dev' /tmp/pompnet-wrangler-deploy.log | tail -n1)
if [ -z "$WORKER_URL" ]; then
  echo "ERROR: Wrangler did not report a workers.dev URL; smoke tests cannot continue."
  exit 1
fi

echo "8) Running public Worker smoke tests at $WORKER_URL ..."

HEALTH_HTTP=$(curl -sS -o /tmp/pompnet-health.json -w '%{http_code}' --retry 5 --retry-all-errors --retry-delay 2 "$WORKER_URL/health")
if [ "$HEALTH_HTTP" != "200" ] || ! jq -e '.ok == true and .service == "pomp-net-mohammad"' /tmp/pompnet-health.json >/dev/null 2>&1; then
  echo "ERROR: /health smoke test failed (HTTP $HEALTH_HTTP). Response:"
  cat /tmp/pompnet-health.json || true
  exit 1
fi

BRAND_HTTP=$(curl -sS -o /tmp/pompnet-brand.json -w '%{http_code}' --retry 5 --retry-all-errors --retry-delay 2 "$WORKER_URL/api/public/brand")
if [ "$BRAND_HTTP" != "200" ] || ! jq -e '((.brandName // "") | ascii_upcase) == "POMP NET MOHAMMAD"' /tmp/pompnet-brand.json >/dev/null 2>&1; then
  echo "ERROR: public brand smoke test failed (HTTP $BRAND_HTTP). Response:"
  cat /tmp/pompnet-brand.json || true
  exit 1
fi

AUTH_HTTP=$(curl -sS -o /tmp/pompnet-auth.json -w '%{http_code}' --retry 5 --retry-all-errors --retry-delay 2 "$WORKER_URL/api/auth/status")
if [ "$AUTH_HTTP" != "200" ] || ! jq -e 'has("needsSetup") and has("envLocked")' /tmp/pompnet-auth.json >/dev/null 2>&1; then
  echo "ERROR: first-run auth status smoke test failed (HTTP $AUTH_HTTP). Response:"
  cat /tmp/pompnet-auth.json || true
  exit 1
fi

DASH_HTTP=$(curl -sS -o /dev/null -w '%{http_code}' --retry 5 --retry-all-errors --retry-delay 2 "$WORKER_URL/sync/dash")
if [ "$DASH_HTTP" != "200" ]; then
  echo "ERROR: /sync/dash smoke test failed (HTTP $DASH_HTTP)."
  exit 1
fi

PORTAL_HTTP=$(curl -sS -o /tmp/pompnet-portal.html -w '%{http_code}' --retry 5 --retry-all-errors --retry-delay 2 "$WORKER_URL/portal")
if [ "$PORTAL_HTTP" != "200" ] || ! grep -qi 'POMP NET MOHAMMAD' /tmp/pompnet-portal.html; then
  echo "ERROR: /portal smoke test failed (HTTP $PORTAL_HTTP)."
  exit 1
fi

echo "HEALTH: $(cat /tmp/pompnet-health.json)"
echo "BRAND: $(jq -c '{brandName, telegramChannel, telegramGroup, telegramSupport}' /tmp/pompnet-brand.json)"
echo "AUTH STATUS: $(jq -c '{needsSetup, envLocked}' /tmp/pompnet-auth.json)"
echo "ROUTES: /sync/dash=HTTP $DASH_HTTP, /portal=HTTP $PORTAL_HTTP"
# A deliberately invalid token must be rejected by PasarGuard itself (404).
# The response marker distinguishes an upstream response from a Worker-local 404.
PG_SUB_HTTP=$(curl -sS -D /tmp/pompnet-pg-sub-headers.txt -o /tmp/pompnet-pg-sub-body.txt -w '%{http_code}' \
  --retry 2 --retry-all-errors --retry-delay 2 \
  "$WORKER_URL/pg-sub/POMP_NET_INVALID_CONNECTIVITY_TEST_TOKEN")
if [ "$PG_SUB_HTTP" = "404" ] && grep -qi '^x-pompnet-subscription-source: pasarguard' /tmp/pompnet-pg-sub-headers.txt; then
  echo "PASARGUARD SUBSCRIPTION GATEWAY: upstream reachable; invalid test token correctly rejected."
else
  echo "WARNING: PasarGuard subscription upstream is not verified (HTTP $PG_SUB_HTTP)."
  cat /tmp/pompnet-pg-sub-body.txt || true
fi

echo "SUCCESS: Worker deployment and public runtime smoke tests passed."
