export const TELEGRAM_LINK_TTL_MS = 15 * 60_000;

export interface TelegramChat {
  id: number;
  title: string;
}

export interface TelegramMessage {
  chat: TelegramChat;
  text: string;
}

export interface TelegramReply {
  chatId: number;
  text: string;
}

export interface TelegramUpdates {
  messages: TelegramMessage[];
  // One past the last update read, message or not, so Telegram does not send them again.
  nextCursor: number;
}

export interface TelegramChatLinker {
  // Uses the token up even when it has expired, so one link connects at most one chat.
  connect(tokenHash: string, chat: TelegramChat, now: Date): Promise<{ agencyName: string } | null>;
}

export interface TelegramInbox {
  // Holds the update cursor for the whole callback, so overlapping runs never handle the same update twice.
  withCursor<T>(handle: (cursor: number, linker: TelegramChatLinker) => Promise<{ nextCursor: number; value: T }>): Promise<T | null>;
}

export interface TelegramInboxDeps {
  inbox: TelegramInbox;
  fetchUpdates: (cursor: number) => Promise<TelegramUpdates>;
  hashToken: (token: string) => Promise<string>;
  now: () => Date;
}

type StartCommand = { token: string | null } | null;

// "/start <token>" from a private chat, or "/start@SomeBot <token>" when the bot is added to a group.
// A bare "/start" comes from someone who found the bot by search instead of through the link.
export function parseStartCommand(text: string): StartCommand {
  const match = /^\/start(?:@\w+)?(?:\s+(\S+))?\s*$/.exec(text);
  if (!match) return null;
  const token = match[1];
  return { token: token && /^[A-Za-z0-9_-]{20,100}$/.test(token) ? token : null };
}

export const HOW_TO_CONNECT_REPLY = "To get alerts here, open your DefWorker dashboard, press Connect Telegram and follow the link it gives you.";

export const LINK_EXPIRED_REPLY = "This link has expired or was already used. Open your DefWorker dashboard and press Connect Telegram again.";

export function connectedReply(agencyName: string): string {
  return `Connected to ${agencyName} on DefWorker. You will get a message here when one of its sites goes down and when it is back.`;
}

// Only /start messages get an answer; the bot is for alerts, not a chat.
export async function readTelegramInbox({ inbox, fetchUpdates, hashToken, now }: TelegramInboxDeps): Promise<TelegramReply[] | null> {
  return inbox.withCursor(async (cursor, linker) => {
    const { messages, nextCursor } = await fetchUpdates(cursor);
    const replies: TelegramReply[] = [];
    for (const { chat, text } of messages) {
      const start = parseStartCommand(text);
      if (!start) continue;
      if (!start.token) {
        replies.push({ chatId: chat.id, text: HOW_TO_CONNECT_REPLY });
        continue;
      }
      const linked = await linker.connect(await hashToken(start.token), chat, now());
      replies.push({ chatId: chat.id, text: linked ? connectedReply(linked.agencyName) : LINK_EXPIRED_REPLY });
    }
    return { nextCursor, value: replies };
  });
}
