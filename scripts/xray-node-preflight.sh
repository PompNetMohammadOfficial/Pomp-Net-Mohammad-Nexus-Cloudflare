#!/usr/bin/env bash
set -u

XRAY_BIN="${XRAY_BIN:-$(command -v xray 2>/dev/null || true)}"
XRAY_API_ADDR="${XRAY_API_ADDR:-127.0.0.1:10085}"

echo "POMP NET MOHAMMAD — read-only Xray node preflight"
echo "READ_ONLY=1"

if [ -n "$XRAY_BIN" ] && [ -x "$XRAY_BIN" ]; then
  echo "XRAY_BINARY=found"
  "$XRAY_BIN" version 2>&1 | head -n 2
else
  echo "XRAY_BINARY=not-found-on-host"
fi

if command -v systemctl >/dev/null 2>&1; then
  if systemctl list-unit-files --type=service --no-legend 2>/dev/null | grep -Eiq 'xray|pasarguard|node'; then
    echo "RELATED_SYSTEMD_UNITS=found"
    systemctl list-unit-files --type=service --no-legend 2>/dev/null | grep -Ei 'xray|pasarguard|node' | awk '{print $1, $2}' | head -n 20
  else
    echo "RELATED_SYSTEMD_UNITS=not-found"
  fi
fi

if command -v docker >/dev/null 2>&1; then
  if docker ps --format '{{.Names}} {{.Image}} {{.Status}}' 2>/dev/null | grep -Eiq 'xray|pasarguard|node'; then
    echo "RELATED_DOCKER_CONTAINERS=found"
    docker ps --format '{{.Names}} {{.Image}} {{.Status}}' 2>/dev/null | grep -Ei 'xray|pasarguard|node' | head -n 20
  else
    echo "RELATED_DOCKER_CONTAINERS=not-found"
  fi
fi

if [ -n "$XRAY_BIN" ] && [ -x "$XRAY_BIN" ]; then
  if command -v jq >/dev/null 2>&1; then
    RESULT="$("$XRAY_BIN" api statsquery --server="$XRAY_API_ADDR" -pattern 'user>>>' 2>/dev/null || true)"
    if [ -n "$RESULT" ] && printf '%s' "$RESULT" | jq -e '.stat != null' >/dev/null 2>&1; then
      COUNT="$(printf '%s' "$RESULT" | jq '.stat | length')"
      echo "XRAY_STATS_API=reachable"
      echo "XRAY_USER_COUNTERS=$COUNT"
    else
      echo "XRAY_STATS_API=not-reachable-or-not-enabled"
      echo "XRAY_API_ADDRESS=$XRAY_API_ADDR"
    fi
  else
    echo "JQ=not-installed; skipped JSON-only API check"
  fi
else
  echo "XRAY_STATS_API=not-tested"
fi

echo "PREFLIGHT_COMPLETE=1"
