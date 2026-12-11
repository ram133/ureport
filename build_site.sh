#!/usr/bin/env bash
set -euo pipefail
cd ~/ureport

[ -z "${TELEGRAM_BOT_TOKEN:-}" ] && [ -f "$HOME/.zshrc" ] && { set -a; source "$HOME/.zshrc"; set +a; }

BOT_USERNAME=$(curl -sS "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getMe" | grep -oE '"username":"[^"]+"' | head -n 1 | cut -d'"' -f4)

if [ -z "$BOT_USERNAME" ]; then
  echo "Error: Could not fetch bot username from Telegram API."
  exit 1
fi

cat << HTML_EOF > index.html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>uReport / iReport — Citizen Dispatch Network</title>
  <style>
    :root {
      --bg: #0b0f17;
      --card: #131a26;
      --border: #232f42;
      --text: #f1f5f9;
      --muted: #94a3b8;
      --tg: #2AABEE;
      --tg-hover: #229ED9;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
      padding: 2rem 1.25rem;
    }
    .container { max-width: 820px; margin: 0 auto; }
    header { text-align: center; padding: 3rem 0 2.5rem; }
    .badge {
      display: inline-block;
      background: rgba(239, 68, 68, 0.15);
      color: #fca5a5;
      border: 1px solid rgba(239, 68, 68, 0.35);
      padding: 0.3rem 0.85rem;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin-bottom: 1rem;
    }
    h1 { font-size: clamp(2rem, 5vw, 3rem); font-weight: 800; letter-spacing: -0.02em; margin-bottom: 1rem; }
    .subtitle { color: var(--muted); font-size: 1.125rem; max-width: 600px; margin: 0 auto 2rem; }
    .cta-row { display: flex; flex-wrap: wrap; gap: 0.85rem; justify-content: center; }
    .btn {
      display: inline-flex; align-items: center; gap: 0.5rem;
      padding: 0.85rem 1.5rem; border-radius: 10px;
      font-weight: 700; text-decoration: none; font-size: 1rem;
    }
    .btn-tg { background: var(--tg); color: #fff; }
    .btn-tg:hover { background: var(--tg-hover); }
    .btn-gh { background: var(--card); color: var(--text); border: 1px solid var(--border); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem; margin: 2.5rem 0; }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1.4rem;
    }
    .card h3 { font-size: 1.05rem; margin-bottom: 0.5rem; }
    .card p { color: var(--muted); font-size: 0.95rem; }
    .commands { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 1.5rem; margin-bottom: 2rem; }
    .commands h2 { font-size: 1.25rem; margin-bottom: 1rem; }
    .cmd-item {
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center;
      padding: 0.75rem 0; border-bottom: 1px solid var(--border); gap: 0.5rem;
    }
    .cmd-item:last-child { border-bottom: none; padding-bottom: 0; }
    code {
      background: #090d14; border: 1px solid var(--border);
      padding: 0.25rem 0.55rem; border-radius: 6px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      color: #38bdf8; font-size: 0.9rem;
    }
    .ranks { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 0.75rem; margin-top: 1rem; }
    .rank-pill {
      background: #090d14; border: 1px solid var(--border);
      border-radius: 10px; padding: 0.85rem; font-size: 0.9rem;
    }
    .rank-pill strong { display: block; margin-bottom: 0.25rem; }
    .rank-pill span { color: var(--muted); font-size: 0.8rem; }
    footer { text-align: center; color: var(--muted); font-size: 0.85rem; margin-top: 3rem; padding-top: 1.5rem; border-top: 1px solid var(--border); }
    footer a { color: #38bdf8; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div class="badge">Live Citizen Newsroom</div>
      <h1>Report Breaking News.<br />Verified by the Community.</h1>
      <p class="subtitle">
        Submit eyewitness dispatches directly on Telegram. Readers vote on credibility in real time to surface trusted field reporters.
      </p>
      <div class="cta-row">
        <a class="btn btn-tg" href="https://t.me/${BOT_USERNAME}" target="_blank" rel="noopener">
          Open @${BOT_USERNAME} on Telegram
        </a>
        <a class="btn btn-gh" href="https://github.com/ram133/ureport" target="_blank" rel="noopener">
          View Open-Source Code
        </a>
      </div>
    </header>

    <section class="grid">
      <div class="card">
        <h3>1. Join &amp; File a Dispatch</h3>
        <p>Message <strong>@${BOT_USERNAME}</strong> directly or add the bot to any community group to publish instant alerts.</p>
      </div>
      <div class="card">
        <h3>2. Peer Credibility Voting</h3>
        <p>Every report includes <strong>👍 Credible</strong> and <strong>👎 Unverified</strong> buttons so readers validate sources on the spot.</p>
      </div>
      <div class="card">
        <h3>3. Earn Reporter Ranks</h3>
        <p>Consistent, accurate reporting builds your public credibility score and unlocks higher press tiers.</p>
      </div>
    </section>

    <section class="commands">
      <h2>Bot Commands</h2>
      <div class="cmd-item">
        <code>/ureport [headline or link]</code>
        <span>Publish an eyewitness uReport dispatch with live voting</span>
      </div>
      <div class="cmd-item">
        <code>/ireport [headline or link]</code>
        <span>Publish an iReport breaking alert with live voting</span>
      </div>
      <div class="cmd-item">
        <code>/status</code>
        <span>Check your current press rank, report count, and credibility score</span>
      </div>
    </section>

    <section class="commands">
      <h2>Press Credibility Tiers</h2>
      <div class="ranks">
        <div class="rank-pill">
          <strong>🥉 Rookie Reporter</strong>
          <span>Starting rank for all new citizen reporters</span>
        </div>
        <div class="rank-pill">
          <strong>🥈 Field Correspondent</strong>
          <span>5+ reports filed and 5+ community score</span>
        </div>
        <div class="rank-pill">
          <strong>🥇 Verified Bureau</strong>
          <span>20+ reports filed and 30+ community score</span>
        </div>
        <div class="rank-pill">
          <strong>⚠️ Flagged Source</strong>
          <span>Community credibility score below -3</span>
        </div>
      </div>
    </section>

    <footer>
      Powered by Cloudflare Workers &amp; Telegram Bot API &middot;
      <a href="https://github.com/ram133/ureport">ram133/ureport</a>
    </footer>
  </div>
</body>
</html>
HTML_EOF

git add index.html
git commit -m "Add public landing page index.html" || true
git push origin main

gh api -X POST repos/ram133/ureport/pages \
  -f "source[branch]=main" \
  -f "source[path]=/" >/dev/null 2>&1 || true

echo "Landing page pushed for @${BOT_USERNAME}."
echo "Live URL (takes ~30-60s to build): https://ram133.github.io/ureport/"
