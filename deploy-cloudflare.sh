#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo "  Pomp Net Mohammad — Cloudflare Workers Deploy   "
echo "=================================================="

if ! command -v npx >/dev/null 2>&1; then
  echo "Error: Node.js / npx is required."
  exit 1
fi

echo "1) Installing dependencies..."
npm install

echo "2) Building frontend SPA..."
npm run build

if grep -q "REPLACE_WITH_YOUR_KV_NAMESPACE_ID" wrangler.toml; then
  echo "3) Creating POMPNET_KV namespace on Cloudflare..."
  KV_OUTPUT=$(npx wrangler kv namespace create POMPNET_KV)
  echo "$KV_OUTPUT"
  KV_ID=$(echo "$KV_OUTPUT" | grep -oE 'id = "[a-f0-9]+"' | head -n1 | cut -d'"' -f2 || true)
  if [ -n "$KV_ID" ]; then
    sed -i.bak "s/REPLACE_WITH_YOUR_KV_NAMESPACE_ID/$KV_ID/g" wrangler.toml && rm -f wrangler.toml.bak
    echo "Updated wrangler.toml with KV ID: $KV_ID"
  else
    echo "Please copy the generated KV id into wrangler.toml before deploying."
    exit 1
  fi
fi

echo "4) Deploying Worker + Static Assets + VLESS Edge to Cloudflare..."
npx wrangler deploy
echo "Done! Your Pomp Net Mohammad panel is live on Cloudflare Workers."
