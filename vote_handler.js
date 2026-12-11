// https://ram133.github.io/
export async function handleVote(env, callbackQuery, msg, direction, currentScore) {
  await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      callback_query_id: callbackQuery.id,
      text: direction === "up" ? "Marked Credible (+1)" : "Marked Unverified (-1)"
    })
  });

  const baseText = msg.text || "";
  const updatedText = /Score:\s*-?\d+/i.test(baseText)
    ? baseText.replace(/Score:\s*-?\d+/i, `Score: ${currentScore}`)
    : `${baseText}\n\nScore: ${currentScore}`;

  await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/editMessageText`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: msg.chat.id,
      message_id: msg.message_id,
      text: updatedText,
      reply_markup: msg.reply_markup
    })
  });
}
