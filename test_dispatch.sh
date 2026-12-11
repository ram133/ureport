#!/usr/bin/env bash
set -euo pipefail
cd ~/ureport

[ -z "${TELEGRAM_BOT_TOKEN:-}" ] && [ -f "$HOME/.zshrc" ] && { set -a; source "$HOME/.zshrc"; set +a; }

# 1. Check if you already messaged the bot before webhook was set or check recent updates
echo "=== Testing live Worker endpoint ==="
HTTP_CODE=$(curl -sS -o /tmp/ureport_test.out -w "%{http_code}" -X POST "https://ureport.3659745.workers.dev" \
  -H "Content-Type: application/json" \
  -d '{
    "update_id": 999999999,
    "message": {
      "message_id": 1,
      "from": { "id": 1000001, "is_bot": false, "first_name": "Founder" },
      "chat": { "id": 1000001, "type": "private" },
      "date": 1796100000,
      "text": "/ureport System check dispatch"
    }
  }')
echo "Worker HTTP status: $HTTP_CODE ($(cat /tmp/ureport_test.out))"

# 2. Verify KV wrote the user record
echo "=== Cloudflare KV Keys ==="
npx --yes wrangler kv key list --binding=IREPORT_KV --remote
echo "=== Founder Profile ==="
npx --yes wrangler kv key get --binding=IREPORT_KV --remote "user:1000001"
echo ""

# 3. Clean up the synthetic test key so KV stays clean for your real Telegram ID
npx --yes wrangler kv key delete --binding=IREPORT_KV --remote "user:1000001" >/dev/null
echo "Test key cleaned up. Now open Telegram, message @CRH2511Bot: /ureport First live dispatch"
