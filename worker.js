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
