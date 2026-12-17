import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createTelegramApi, sha256Hex } from "./telegram-api";

function fakeFetch(body: unknown, status = 200) {
  const calls: { url: string; body: unknown }[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { fetchImpl, calls };
}

describe("telegram api", () => {
  it("reads text messages with a readable chat name and moves past every update", async () => {
    const { fetchImpl, calls } = fakeFetch({
      ok: true,
      result: [
        { update_id: 700, message: { chat: { id: 4101, type: "private", first_name: "Andrii", last_name: "K" }, text: "/start abc" } },
        { update_id: 701, message: { chat: { id: -1002233445566, type: "supergroup", title: "Northlane alerts" }, text: "/start@DefWorkerBot abc" } },
        { update_id: 702, message: { chat: { id: 4101, type: "private", first_name: "Andrii" } } },
      ],
    });

    const updates = await createTelegramApi(fetchImpl, "123:secret", 4).getUpdates(700);

    expect(updates).toEqual({
      messages: [
        { chat: { id: 4101, title: "Andrii K" }, text: "/start abc" },
        { chat: { id: -1002233445566, title: "Northlane alerts" }, text: "/start@DefWorkerBot abc" },
      ],
      nextCursor: 703,
    });
    expect(calls[0]).toEqual({ url: "https://api.telegram.org/bot123:secret/getUpdates", body: { offset: 700, limit: 4, timeout: 0, allowed_updates: ["message"] } });
  });

  it("keeps the cursor when there is nothing new", async () => {
    const { fetchImpl } = fakeFetch({ ok: true, result: [] });

    expect(await createTelegramApi(fetchImpl, "123:secret", 4).getUpdates(700)).toEqual({ messages: [], nextCursor: 700 });
  });

  it("does not put the bot token in its errors", async () => {
    const { fetchImpl } = fakeFetch({ ok: false }, 401);

    await expect(createTelegramApi(fetchImpl, "123:secret", 4).getUpdates(0)).rejects.toThrow("Telegram getUpdates failed with status 401");
    await expect(createTelegramApi(fetchImpl, "123:secret", 4).getUpdates(0)).rejects.not.toThrow("secret");
  });

  it("hashes link tokens the same way as the web app", async () => {
    const token = "k3Jx9_TqA-v2mR8wLpZ0bYc4NdE7hUfS1oGiW5aQe6s";

    expect(await sha256Hex(token)).toBe(createHash("sha256").update(token).digest("hex"));
  });

  it("sends a message without link previews", async () => {
    const { fetchImpl, calls } = fakeFetch({ ok: true, result: {} });

    await createTelegramApi(fetchImpl, "123:secret", 4).sendMessage(-1002233445566, "🔴 Main shop is down");

    expect(calls[0]?.body).toEqual({ chat_id: -1002233445566, text: "🔴 Main shop is down", link_preview_options: { is_disabled: true } });
  });

  it("refuses a chat id that is not a whole number", async () => {
    const { fetchImpl, calls } = fakeFetch({ ok: true, result: {} });

    await expect(createTelegramApi(fetchImpl, "123:secret", 4).sendMessage(Number("abc"), "hi")).rejects.toThrow("not a whole number");
    expect(calls).toEqual([]);
  });
});
