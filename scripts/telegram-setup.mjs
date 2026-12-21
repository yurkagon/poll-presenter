const token = process.env.TELEGRAM_BOT_TOKEN;
const username = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, '');
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const publicUrl = process.env.PUBLIC_URL;

if (!token || !username || !secret || !publicUrl) {
  throw new Error('Set TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME, TELEGRAM_WEBHOOK_SECRET and PUBLIC_URL');
}

const url = new URL('/api/telegram/webhook', publicUrl);
if (url.protocol !== 'https:') throw new Error('PUBLIC_URL must use HTTPS');

async function call(method, body) {
  let response;
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error(`Telegram API request for ${method} failed`);
  }

  const result = await response.json();
  if (!response.ok || !result.ok) {
    throw new Error(`Telegram rejected ${method} (HTTP ${response.status})`);
  }
  return result.result;
}

const bot = await call('getMe', {});
if (bot.username.toLowerCase() !== username.toLowerCase()) {
  throw new Error('TELEGRAM_BOT_USERNAME does not belong to the configured bot');
}

await call('setWebhook', {
  url: url.href,
  allowed_updates: ['message'],
  secret_token: secret,
});
console.log(`Webhook configured for @${bot.username}. Set the Main Mini App URL in BotFather to ${new URL('/vote', publicUrl)}.`);
