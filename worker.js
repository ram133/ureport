// https://ram133.github.io/
// File: ureport/worker.js
const esc = (s) => String(s ?? "")
  .replace(/&/g, "&")
  .replace(/</g, "<")
  .replace(/>/g, ">");

const LIVE_HUB = "https://ram133.github.io/ureport/";

const QUIZZES = [
  {
    q: "What is the capital of Guam?",
    options: ["Hagåtña", "Tamuning", "Dededo", "Agat"],
    correct: 0,
    explain: "Hagåtña is the capital of Guam."
  },
  {
    q: "Which ocean surrounds Guam?",
    options: ["Atlantic", "Pacific", "Indian", "Arctic"],
    correct: 1,
    explain: "Guam is in the western Pacific Ocean."
  },
  {
    q: "What is a traditional Chamorro word for thank you?",
    options: ["Si Yu'os Ma'ase", "Hafa Adai", "Buenas", "Adios"],
    correct: 0,
    explain: "Si Yu'os Ma'ase means thank you in Chamorro."
  },
  {
    q: "Guam is a territory of which country?",
    options: ["Japan", "Philippines", "United States", "Australia"],
    correct: 2,
    explain: "Guam is an unincorporated territory of the United States."
  },
  {
    q: "What is the largest village on Guam by population?",
    options: ["Tamuning", "Dededo", "Yigo", "Mangilao"],
    correct: 1,
    explain: "Dededo is the most populous village on Guam."
  }
];

const FACTS = [
  "Guam is the largest and southernmost island in the Mariana Islands.",
  "The indigenous people of Guam are the Chamorro.",
  "Guam's motto is 'Where America's Day Begins' because of its location.",
  "The latte stone is a traditional Chamorro architectural feature.",
  "Guam has a tropical marine climate with a rainy season and a dry season.",
  "Two Lovers Point (Puntan Dos Amantes) is a famous lookout with a romantic legend.",
  "The University of Guam is the only four-year university on the island."
];

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("iReport/uReport Active");
    const update = await request.json();

    if (update.callback_query) {
      const cb = update.callback_query;
      const data = String(cb.data || "");

      if (data.startsWith("quiz:")) {
        const parts = data.split(":");
        const quizIndex = parseInt(parts[1], 10);
        const choice = parseInt(parts[2], 10);
        const quiz = QUIZZES[quizIndex];
        if (!quiz) {
          await answerCb(env.BOT_TOKEN, cb.id, "Quiz expired.");
          return new Response("OK");
        }
        const isCorrect = choice === quiz.correct;
        const feedback = isCorrect
          ? `✅ Correct! ${quiz.explain}`
          : `❌ Not quite. The answer is ${quiz.options[quiz.correct]}. ${quiz.explain}`;
        await answerCb(env.BOT_TOKEN, cb.id, isCorrect ? "Correct!" : "Try again next time!");
        if (cb.message) {
          await editMsg(env.BOT_TOKEN, cb.message.chat.id, cb.message.message_id, feedback);
        }
        return new Response("OK");
      }

      const parts = data.split(":");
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
        `• <code>/status</code> — View your press rank & score\n\n` +
        `<b>Learn more about Guam:</b>\n` +
        `• <code>/quiz</code> — Quick educational question\n` +
        `• <code>/fact</code> — Interesting Guam fact\n\n` +
        `<b>Live Hub:</b> <a href="${LIVE_HUB}">Open the web page</a>`
      );
      return new Response("OK");
    }

    if (/^\/(hub|live|web)(@\w+)?\b/i.test(rawText)) {
      await sendMsg(
        env.BOT_TOKEN,
        chatId,
        `🌐 <b>Live uReport Hub</b>\n\nView the full feed, ranks, and tools here:\n<a href="${LIVE_HUB}">${LIVE_HUB}</a>`
      );
      return new Response("OK");
    }

    if (/^\/status(@\w+)?\b/i.test(rawText)) {
      const user = JSON.parse(await env.IREPORT_KV.get(`user:${userId}`) || `{"reports":0,"score":0,"name":"${userName}"}`);
      await sendMsg(
        env.BOT_TOKEN,
        chatId,
        `📊 <b>${esc(user.name)}</b>\nRank: ${getRank(user)}\nReports Filed: ${user.reports}\nCommunity Score: ${user.score}\n\n<a href="${LIVE_HUB}">View on live hub</a>`
      );
      return new Response("OK");
    }

    if (/^\/quiz(@\w+)?\b/i.test(rawText)) {
      const quizIndex = Math.floor(Math.random() * QUIZZES.length);
      const quiz = QUIZZES[quizIndex];
      const keyboard = {
        inline_keyboard: quiz.options.map((opt, i) => [
          { text: opt, callback_data: `quiz:${quizIndex}:${i}` }
        ])
      };
      await sendMsg(env.BOT_TOKEN, chatId, `<b>Quiz:</b> ${esc(quiz.q)}`, keyboard);
      return new Response("OK");
    }

    if (/^\/fact(@\w+)?\b/i.test(rawText)) {
      const fact = FACTS[Math.floor(Math.random() * FACTS.length)];
      await sendMsg(env.BOT_TOKEN, chatId, `💡 <b>Guam Fact</b>\n\n${esc(fact)}`);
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
        `${esc(reportBody)}\n\n` +
        `<a href="${LIVE_HUB}">See it on the live hub</a>`;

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
  const payload = { chat_id: chatId, message_id: messageId, text, parse_mode: "HTML" };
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
