#!/usr/bin/env bash
set -euo pipefail
cd ~/ureport

[ -z "${TELEGRAM_BOT_TOKEN:-}" ] && [ -f "$HOME/.zshrc" ] && { set -a; source "$HOME/.zshrc"; set +a; }

# 1. Open @CRH2511Bot directly in Telegram
open "https://t.me/CRH2511Bot"
echo "Opened https://t.me/CRH2511Bot — click START in Telegram and send: /ureport First live dispatch"
read -p "Press Enter here after sending your first /ureport in Telegram to verify your KV record..."

# 2. Check Cloudflare KV to confirm your user record was created
npx --yes wrangler kv key list --binding=IREPORT_KV --remote
