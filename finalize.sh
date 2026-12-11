#!/usr/bin/env bash
set -euo pipefail
cd ~/ureport

[ -z "${TELEGRAM_BOT_TOKEN:-}" ] && [ -f "$HOME/.zshrc" ] && { set -a; source "$HOME/.zshrc"; set +a; }

# 1. Push BOT_TOKEN directly into Cloudflare Worker runtime secrets
printf '%s' "$TELEGRAM_BOT_TOKEN" | npx --yes wrangler secret put BOT_TOKEN

# 2. Ignore .wrangler cache in Git and push clean state
grep -qxF '.wrangler/' .gitignore 2>/dev/null || echo '.wrangler/' >> .gitignore
git rm -rf --cached .wrangler >/dev/null 2>&1 || true
git add .gitignore
git diff --cached --quiet || (git commit -m "Ignore .wrangler cache" && git push)

# 3. Verify Telegram webhook registration
curl -sS "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo"
echo ""
