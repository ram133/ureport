#!/usr/bin/env bash
set -euo pipefail

cd ~/ureport

# 1. Load ~/.zshrc if TELEGRAM_BOT_TOKEN isn't already exported in this subshell
if [ -z "${TELEGRAM_BOT_TOKEN:-}" ] && [ -f "$HOME/.zshrc" ]; then
  set -a
  source "$HOME/.zshrc"
  set +a
fi

if [ -z "${TELEGRAM_BOT_TOKEN:-}" ]; then
  echo "Error: TELEGRAM_BOT_TOKEN is not set in environment or ~/.zshrc."
  exit 1
fi

# 2. Verify GitHub CLI login
gh auth status >/dev/null

# 3. Create worker.js
cat << 'WORKER_EOF' > worker.js
export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("iReport/uReport Active");
    const update = await request.json();

    if (update.callback_query) {
      const cb = update.callback_query;
      const [action, authorId, msgId] = cb.data.split(":");
      const voterId = cb.from.id.toString();

      if (voterId === authorId) return answerCb(env.BOT_TOKEN, cb.id, "You cannot vote on your own report.");

      const voteKey = `vote:${msgId}:${voterId}`;
      const existingVote = await env.IREPORT_KV.get(voteKey);
      if (existingVote === action) return answerCb(env.BOT_TOKEN, cb.id, "Vote already recorded.");

      await env.IREPORT_KV.put(voteKey, action);
      const userKey = `user:${authorId}`;
      const user = JSON.parse(await env.IREPORT_KV.get(userKey) || '{"reports":0,"score":0,"name":"Reporter"}');

      if (action === "up") user.score += existingVote ? 2 : 1;
      if (action === "down") user.score -= existingVote ? 2 : 1;

      await env.IREPORT_KV.put(userKey, JSON.stringify(user));
      await answerCb(env.BOT_TOKEN, cb.id, `Voted ${action.toUpperCase()}! Author credibility: ${user.score}`);
      return new Response("OK");
    }

    const msg = update.message;
    if (!msg || !msg.text) return new Response("OK");

    const chatId = msg.chat.id;
    const userId = msg.from.id.toString();
    const userName = msg.from.first_name || "Citizen";
    const text = msg.text.trim();

    const getRank = (u) => {
      if (u.reports >= 20 && u.score >= 30) return "🥇 Verified Bureau";
      if (u.reports >= 5 && u.score >= 5) return "🥈 Field Correspondent";
      if (u.score < -3) return "⚠️ Flagged Source";
      return "🥉 Rookie Reporter";
    };

    if (text.startsWith("/status")) {
      const user = JSON.parse(await env.IREPORT_KV.get(`user:${userId}`) || `{"reports":0,"score":0,"name":"${userName}"}`);
      await sendMsg(env.BOT_TOKEN, chatId, `📊 *${user.name}*\nRank: ${getRank(user)}\nReports Filed: ${user.reports}\nCommunity Score: ${user.score}`);
      return new Response("OK");
    }

    if (text.startsWith("/ireport") || text.startsWith("/ureport")) {
      const reportBody = text.replace(/^\/(i|u)report\s*/i, "");
      if (!reportBody) {
        await sendMsg(env.BOT_TOKEN, chatId, "Usage: `/ireport [Your headline, link, or breaking news]`");
        return new Response("OK");
      }

      const userKey = `user:${userId}`;
      const user = JSON.parse(await env.IREPORT_KV.get(userKey) || `{"reports":0,"score":0,"name":"${userName}"}`);
      user.reports += 1;
      user.name = userName;
      await env.IREPORT_KV.put(userKey, JSON.stringify(user));

      const tag = text.toLowerCase().startsWith("/ireport") ? "iREPORT" : "uREPORT";
      const postText = `🚨 *${tag} DISPATCH*\n👤 *${userName}* (${getRank(user)})\n📈 Reports: ${user.reports} | Score: ${user.score}\n\n${reportBody}`;

      const keyboard = {
        inline_keyboard: [[
          { text: "👍 Credible", callback_data: `up:${userId}:${msg.message_id}` },
          { text: "👎 Unverified", callback_data: `down:${userId}:${msg.message_id}` }
        ]]
      };

      await sendMsg(env.BOT_TOKEN, chatId, postText, keyboard);
    }

    return new Response("OK");
  }
};

async function sendMsg(token, chatId, text, replyMarkup = null) {
  const payload = { chat_id: chatId, text, parse_mode: "Markdown" };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

async function answerCb(token, cbId, text) {
  await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ callback_query_id: cbId, text })
  });
}
WORKER_EOF

# 4. Provision Cloudflare KV + wrangler.toml (prompts browser login only if not already authed)
npx --yes wrangler whoami >/dev/null 2>&1 || npx --yes wrangler login
KV_OUT=$(npx --yes wrangler kv namespace create IREPORT_KV 2>&1 || true)
KV_ID=$(printf '%s\n' "$KV_OUT" | grep -oE '[a-f0-9]{32}' | head -n 1 || true)

if [ -z "$KV_ID" ]; then
  KV_ID=$(npx --yes wrangler kv namespace list 2>/dev/null | grep -B 2 '"IREPORT_KV"' | grep -oE '[a-f0-9]{32}' | head -n 1 || true)
fi

if [ -z "$KV_ID" ]; then
  echo "Error: Could not create or find KV namespace IREPORT_KV."
  exit 1
fi

cat << TOML_EOF > wrangler.toml
name = "ureport"
main = "worker.js"
compatibility_date = "2026-12-01"

[[kv_namespaces]]
binding = "IREPORT_KV"
id = "$KV_ID"
TOML_EOF

# 5. Create GitHub Actions workflow
mkdir -p .github/workflows
cat << 'YML_EOF' > .github/workflows/deploy.yml
name: Deploy uReport Worker
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          secrets: |
            BOT_TOKEN
        env:
          BOT_TOKEN: ${{ secrets.BOT_TOKEN }}
YML_EOF

# 6. Git init, commit, create private GitHub repo, set BOT_TOKEN secret, and push
git init -b main
git add .
git commit -m "Initialize uReport Cloudflare Worker and GitHub Actions"

if ! gh repo view ureport >/dev/null 2>&1; then
  gh repo create ureport --private --source=. --remote=origin --push
else
  git remote get-url origin >/dev/null 2>&1 || git remote add origin "$(gh repo view ureport --json url -q .url)"
  git push -u origin main
fi

gh secret set BOT_TOKEN --body "$TELEGRAM_BOT_TOKEN"

# 7. Deploy worker directly so we get its exact *.workers.dev URL and register Telegram webhook
DEPLOY_OUT=$(npx --yes wrangler deploy 2>&1)
WORKER_URL=$(printf '%s\n' "$DEPLOY_OUT" | grep -oE 'https://[a-zA-Z0-9.-]+\.workers\.dev' | head -n 1 || true)

if [ -n "$WORKER_URL" ]; then
  curl -sS -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
    -d "url=${WORKER_URL}" >/dev/null
  echo "Deployed and webhook set to: $WORKER_URL"
else
  echo "Deployed. Set webhook once your workers.dev URL appears above:"
  echo "curl -X POST \"https://api.telegram.org/bot\$TELEGRAM_BOT_TOKEN/setWebhook\" -d \"url=https://ureport.<SUBDOMAIN>.workers.dev\""
fi

if ! gh secret list 2>/dev/null | grep -q '^CLOUDFLARE_API_TOKEN'; then
  echo "Note: Add CLOUDFLARE_API_TOKEN to GitHub Secrets if you want future git pushes to auto-deploy via GitHub Actions."
fi
