import type { TelegramUpdates } from "@defworker/core";
import * as z from "zod/mini";

const chatSchema = z.object({
  id: z.int(),
  type: z.string(),
  title: z.optional(z.string()),
  first_name: z.optional(z.string()),
  last_name: z.optional(z.string()),
  username: z.optional(z.string()),
});

const updatesSchema = z.object({
  ok: z.literal(true),
  result: z.array(z.object({ update_id: z.int(), message: z.optional(z.object({ chat: chatSchema, text: z.optional(z.string()) })) })),
});

function chatTitle(chat: z.infer<typeof chatSchema>): string {
  const person = [chat.first_name, chat.last_name].filter(Boolean).join(" ");
  return chat.title ?? (person || (chat.username ? `@${chat.username}` : `Chat ${chat.id}`));
}

export function createTelegramApi(fetchImpl: typeof fetch, botToken: string, updatesPerRun: number) {
  const call = async (method: string, body: object): Promise<unknown> => {
    const response = await fetchImpl(`https://api.telegram.org/bot${botToken}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    // The URL holds the bot token, so errors name only the method.
    if (!response.ok) throw new Error(`Telegram ${method} failed with status ${response.status}`);
    return response.json();
  };

  return {
    async getUpdates(cursor: number): Promise<TelegramUpdates> {
      const { result } = updatesSchema.parse(await call("getUpdates", { offset: cursor, limit: updatesPerRun, timeout: 0, allowed_updates: ["message"] }));
      const last = result.at(-1);
      return {
        messages: result.flatMap(({ message }) => (message?.text ? [{ chat: { id: message.chat.id, title: chatTitle(message.chat) }, text: message.text }] : [])),
        nextCursor: last ? last.update_id + 1 : cursor,
      };
    },

    async sendMessage(chatId: number, text: string): Promise<void> {
      if (!Number.isSafeInteger(chatId)) throw new Error("Telegram chat id is not a whole number");
      await call("sendMessage", { chat_id: chatId, text, link_preview_options: { is_disabled: true } });
    },
  };
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
