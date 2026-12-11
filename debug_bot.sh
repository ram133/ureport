#!/usr/bin/env bash
set -euo pipefail
cd ~/ureport

[ -z "${TELEGRAM_BOT_TOKEN:-}" ] && [ -f "$HOME/.zshrc" ] && { set -a; source "$HOME/.zshrc"; set +a; }

echo "=== 1. Telegram Webhook Status ==="
curl -sS "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo"
echo -e "\n\n=== 2. Worker Secrets ==="
npx --yes wrangler secret list
echo -e "\n=== 3. Tailing Live Worker Logs (send /ureport test in Telegram now, Ctrl+C when done) ==="
npx --yes wrangler tail
