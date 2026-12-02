// https://ram133.github.io/
// File: ureport/worker.js
const esc = (s) => String(s ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;");

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("iReport/uReport Active");
    const update = await request.json();

    if (update.callback_query) {
      const cb = update.callback_query;
      const parts = String(cb.data || "").split(":");
      const action = parts[0];
      const authorId = parts[1] || cb.from.id.toString();
      const msgId = parts[2] || (cb.message ? String(cb.message.message_id) : "0");
      const voterId = cb.from.id.toString();

      if (action !== "up" && action !== "down") {
        await answerCb(env.BOT_TOKEN, cb.id, "Unknown vote action.");
        return new Response("OK");
      }

      const voteKey = `vote:${msgId}:${voterId}`;
      const existingVote = await env.IREPORT_KV.get(voteKey);
      if (existingVote === action) {
        await answerCb(env.BOT_TOKEN, cb.id, "Vote already recorded.");
        return new Response("OK");
      }

      await env.IREPORT_KV.put(voteKey, action);
      const userKey = `user:${authorId}`;
      const user = JSON.parse(await env.IREPORT_KV.get(userKey) || '{"reports":0,"score":0,"name":"Reporter"}');

      if (action === "up") user.score += existingVote ? 2 : 1;
      if (action === "down") user.score -= existingVote ? 2 : 1;

      await env.IREPORT_KV.put(userKey, JSON.stringify(user));

      if (cb.message && cb.message.text) {
        const currentText = cb.message.text;
        const updatedText = /Score:\s*-?\d+/i.test(currentText)
          ? currentText.replace(/Score:\s*-?\d+/i, `Score: ${user.score}`)
          : `${currentText}\n\nScore: ${user.score}`;

        await editMsg(env.BOT_TOKEN, cb.message.chat.id, cb.message.message_id, updatedText, cb.message.reply_markup);
      }

      await answerCb(env.BOT_TOKEN, cb.id, `Voted ${action.toUpperCase()}! Author score: ${user.score}`);
      return new Response("OK");
    }

    const msg = update.message;
    if (!msg) return new Response("OK");

    const rawText = (msg.text || msg.caption || "").trim();
    if (!rawText) return new Response("OK");

    const chatId = msg.chat.id;
    const userId = msg.from.id.toString();
    const userName = msg.from.first_name || "Citizen";

    const getRank = (u) => {
      if (u.reports >= 20 && u.score >= 30) return "🥇 Verified Bureau";
      if (u.reports >= 5 && u.score >= 5) return "🥈 Field Correspondent";
      if (u.score < -3) return "⚠️ Flagged Source";
      return "🥉 Rookie Reporter";
    };

    if (/^\/(start|help)(@\w+)?\b/i.test(rawText)) {
      await sendMsg(
        env.BOT_TOKEN,
        chatId,
        `📡 <b>Welcome to uReport / iReport</b>\n\n` +
        `Submit breaking news and eyewitness dispatches:\n` +
        `• <code>/ureport Your headline or link</code>\n` +
        `• <code>/ireport Breaking alert or link</code>\n` +
        `• <code>/status</code> — View your press rank &amp; score`
      );
      return new Response("OK");
    }

    if (/^\/status(@\w+)?\b/i.test(rawText)) {
      const user = JSON.parse(await env.IREPORT_KV.get(`user:${userId}`) || `{"reports":0,"score":0,"name":"${userName}"}`);
      await sendMsg(
        env.BOT_TOKEN,
        chatId,
        `📊 <b>${esc(user.name)}</b>\nRank: ${getRank(user)}\nReports Filed: ${user.reports}\nCommunity Score: ${user.score}`
      );
      return new Response("OK");
    }

    const reportMatch = rawText.match(/^\/(i|u)report(@\w+)?(?:\s+([\s\S]+))?$/i);
    if (reportMatch) {
      const tag = reportMatch[1].toLowerCase() === "i" ? "iREPORT" : "uREPORT";
      const reportBody = (reportMatch[3] || "").trim();

      if (!reportBody) {
        await sendMsg(env.BOT_TOKEN, chatId, `Usage: <code>/${tag.toLowerCase()} Your headline, link, or breaking news</code>`);
        return new Response("OK");
      }

      const userKey = `user:${userId}`;
      const user = JSON.parse(await env.IREPORT_KV.get(userKey) || `{"reports":0,"score":0,"name":"${userName}"}`);
      user.reports += 1;
      user.name = userName;
      await env.IREPORT_KV.put(userKey, JSON.stringify(user));

      const postText =
        `🚨 <b>${tag} DISPATCH</b>\n` +
        `👤 <b>${esc(userName)}</b> (${getRank(user)})\n` +
        `📈 Reports: ${user.reports} | Score: ${user.score}\n\n` +
        `${esc(reportBody)}`;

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
  const payload = { chat_id: chatId, text, parse_mode: "HTML" };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) console.error("Telegram sendMessage failed:", await res.text());
}

async function editMsg(token, chatId, messageId, text, replyMarkup = null) {
  const payload = { chat_id: chatId, message_id: messageId, text };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  const res = await fetch(`https://api.telegram.org/bot${token}/editMessageText`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) console.error("Telegram editMessageText failed:", await res.text());
}

async function answerCb(token, cbId, text) {
  await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ callback_query_id: cbId, text })
  });
}
