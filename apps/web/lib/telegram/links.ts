export interface TelegramLinks {
  privateChat: string;
  group: string;
}

// The token travels as the /start payload; Telegram allows up to 64 characters of [A-Za-z0-9_-].
export function telegramLinks(botUsername: string, token: string): TelegramLinks {
  const bot = encodeURIComponent(botUsername);
  const payload = encodeURIComponent(token);
  return { privateChat: `https://t.me/${bot}?start=${payload}`, group: `https://t.me/${bot}?startgroup=${payload}` };
}
