#!/usr/bin/env bash
set -euo pipefail
cd ~/ureport

[ -z "${TELEGRAM_BOT_TOKEN:-}" ] && [ -f "$HOME/.zshrc" ] && { set -a; source "$HOME/.zshrc"; set +a; }

CMDS='[
  {"command": "ureport", "description": "Submit an eyewitness uReport dispatch"},
  {"command": "ireport", "description": "Submit a breaking iReport alert"},
  {"command": "status", "description": "Check your press rank and credibility score"},
  {"command": "help", "description": "Show reporting instructions"}
]'

for SCOPE in '{"type":"default"}' '{"type":"all_private_chats"}' '{"type":"all_group_chats"}'; do
  curl -sS -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setMyCommands" \
    -H "Content-Type: application/json" \
    -d "{\"commands\": ${CMDS}, \"scope\": ${SCOPE}}"
  echo ""
done

echo "=== Registered Commands for @CRH2511Bot ==="
curl -sS "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getMyCommands"
echo ""
