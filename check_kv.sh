#!/usr/bin/env bash
set -euo pipefail
cd ~/ureport

KEYS=$(npx --yes wrangler kv key list --binding=IREPORT_KV --remote)
echo "$KEYS"

USER_KEY=$(printf '%s\n' "$KEYS" | grep -oE '"user:[0-9]+"' | head -n 1 | tr -d '"' || true)
if [ -n "$USER_KEY" ]; then
  echo -e "\n=== User Profile ($USER_KEY) ==="
  npx --yes wrangler kv key get --binding=IREPORT_KV --remote "$USER_KEY"
  echo ""
fi
