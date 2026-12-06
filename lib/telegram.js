const MAX_MESSAGE_LENGTH = 3900;

export function truncate(value, max = MAX_MESSAGE_LENGTH) {
  const text = String(value ?? "").trim();
  if (text.length <= max) return text;
  return text.slice(0, max - 1) + "…";
}

export async function sendTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.warn("Telegram is not configured; alert skipped.");
    return false;
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: truncate(text),
          disable_web_page_preview: true,
        }),
      },
    );

    if (!response.ok) {
      console.error(`Telegram request failed with status ${response.status}`);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Telegram request failed:", error?.message || error);
    return false;
  }
}
