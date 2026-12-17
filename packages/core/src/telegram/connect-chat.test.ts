import { describe, expect, it } from "vitest";
import { connectedReply, HOW_TO_CONNECT_REPLY, LINK_EXPIRED_REPLY, parseStartCommand, readTelegramInbox, type TelegramChat, type TelegramChatLinker, type TelegramInbox, type TelegramMessage } from "./connect-chat";

const token = "k3Jx9_TqA-v2mR8wLpZ0bYc4NdE7hUfS1oGiW5aQe6s";
const now = new Date("2026-12-17T12:00:00Z");
const studio: TelegramChat = { id: 4101, title: "Northlane alerts" };

describe("parseStartCommand", () => {
  it.each([
    [`/start ${token}`, token],
    [`/start@DefWorkerBot ${token}`, token],
    [`/start   ${token}  `, token],
  ])("reads the token from %s", (text, expected) => {
    expect(parseStartCommand(text)).toEqual({ token: expected });
  });

  it.each(["/start", "/start@DefWorkerBot", "/start short", "/start bad*token*that-is-long-enough"])("sees a start without a usable token in %s", (text) => {
    expect(parseStartCommand(text)).toEqual({ token: null });
  });

  it.each(["hello", `/stop ${token}`, `/start ${token} extra`, `please /start ${token}`, `/starter ${token}`])("ignores %s", (text) => {
    expect(parseStartCommand(text)).toBeNull();
  });
});

function fakeInbox(cursor: number, agencies: Record<string, string>) {
  const saved: number[] = [];
  const connected: { tokenHash: string; chat: TelegramChat }[] = [];
  const linker: TelegramChatLinker = {
    connect: async (tokenHash, chat) => {
      const agencyName = agencies[tokenHash];
      if (!agencyName) return null;
      delete agencies[tokenHash];
      connected.push({ tokenHash, chat });
      return { agencyName };
    },
  };
  const inbox: TelegramInbox = {
    withCursor: async (handle) => {
      const { nextCursor, value } = await handle(cursor, linker);
      saved.push(nextCursor);
      return value;
    },
  };
  return { inbox, saved, connected };
}

const run = (inbox: TelegramInbox, messages: TelegramMessage[], seen: number[] = []) =>
  readTelegramInbox({
    inbox,
    fetchUpdates: async (cursor) => {
      seen.push(cursor);
      return { messages, nextCursor: 58 };
    },
    hashToken: async (value) => `hash:${value}`,
    now: () => now,
  });

describe("readTelegramInbox", () => {
  it("connects the chat that sent a valid start link and says so", async () => {
    const { inbox, saved, connected } = fakeInbox(41, { [`hash:${token}`]: "Northlane Studio" });
    const seen: number[] = [];

    expect(await run(inbox, [{ chat: studio, text: `/start ${token}` }], seen)).toEqual([{ chatId: 4101, text: connectedReply("Northlane Studio") }]);
    expect(connected).toEqual([{ tokenHash: `hash:${token}`, chat: studio }]);
    expect(seen).toEqual([41]);
    expect(saved).toEqual([58]);
  });

  it("explains an expired or reused link", async () => {
    const { inbox } = fakeInbox(41, {});

    expect(await run(inbox, [{ chat: studio, text: `/start ${token}` }])).toEqual([{ chatId: 4101, text: LINK_EXPIRED_REPLY }]);
  });

  it("tells someone who found the bot by search how to connect", async () => {
    const { inbox, connected } = fakeInbox(41, {});

    expect(await run(inbox, [{ chat: studio, text: "/start" }])).toEqual([{ chatId: 4101, text: HOW_TO_CONNECT_REPLY }]);
    expect(connected).toEqual([]);
  });

  it("stays quiet on other messages but still moves past them", async () => {
    const { inbox, saved } = fakeInbox(41, {});

    expect(await run(inbox, [{ chat: studio, text: "is my site ok?" }])).toEqual([]);
    expect(saved).toEqual([58]);
  });

  it("does nothing while another run holds the cursor", async () => {
    const busy: TelegramInbox = { withCursor: async () => null };

    expect(await run(busy, [{ chat: studio, text: `/start ${token}` }])).toBeNull();
  });
});
