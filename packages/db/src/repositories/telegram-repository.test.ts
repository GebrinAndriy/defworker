import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, telegramBotState, telegramChats, telegramLinkTokens } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createTelegramChatRepository, createTelegramInbox } from "./telegram-repository";

const now = new Date("2026-12-17T12:00:00Z");
const minutesFromNow = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
const chat = { id: -1002233445566, title: "Northlane alerts" };

describe("telegram repositories", () => {
  let db: Database;
  let close: () => Promise<void>;
  let agencyId: string;

  async function connectWith(tokenHash: string, at = now) {
    return createTelegramInbox(db).withCursor(async (cursor, linker) => ({ nextCursor: cursor, value: await linker.connect(tokenHash, chat, at) }));
  }

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
    const [agency] = await db.insert(agencies).values({ name: "Northlane Studio", slug: "northlane" }).returning({ id: agencies.id });
    agencyId = agency!.id;
  });

  afterEach(async () => {
    await close();
  });

  it("connects a chat with a fresh link and uses the link up", async () => {
    await createTelegramChatRepository(db).createLinkToken(agencyId, "hash-1", minutesFromNow(15), now);

    expect(await connectWith("hash-1")).toEqual({ agencyName: "Northlane Studio" });
    expect(await createTelegramChatRepository(db).listByAgency(agencyId)).toEqual([{ chatId: chat.id, title: "Northlane alerts", connectedAt: now }]);
    expect(await connectWith("hash-1")).toBeNull();
  });

  it("reports a link as pending until a chat uses it, and only to its own agency", async () => {
    const repo = createTelegramChatRepository(db);
    const [other] = await db.insert(agencies).values({ name: "Other", slug: "other" }).returning({ id: agencies.id });
    await repo.createLinkToken(agencyId, "hash-1", minutesFromNow(15), now);

    expect(await repo.isLinkPending(agencyId, "hash-1")).toBe(true);
    expect(await repo.isLinkPending(other!.id, "hash-1")).toBe(false);
    await connectWith("hash-1");
    expect(await repo.isLinkPending(agencyId, "hash-1")).toBe(false);
  });

  it("refuses an expired link and removes it", async () => {
    await createTelegramChatRepository(db).createLinkToken(agencyId, "hash-1", minutesFromNow(15), now);

    expect(await connectWith("hash-1", minutesFromNow(16))).toBeNull();
    expect(await db.select().from(telegramLinkTokens)).toEqual([]);
    expect(await db.select().from(telegramChats)).toEqual([]);
  });

  it("keeps one row when the same chat connects twice", async () => {
    const repo = createTelegramChatRepository(db);
    await repo.createLinkToken(agencyId, "hash-1", minutesFromNow(15), now);
    await repo.createLinkToken(agencyId, "hash-2", minutesFromNow(15), now);

    await connectWith("hash-1");
    await connectWith("hash-2");

    expect(await repo.listByAgency(agencyId)).toHaveLength(1);
  });

  it("drops the agency's expired links when it makes a new one", async () => {
    const repo = createTelegramChatRepository(db);
    await repo.createLinkToken(agencyId, "old", minutesFromNow(-1), minutesFromNow(-16));

    await repo.createLinkToken(agencyId, "new", minutesFromNow(15), now);

    expect((await db.select({ tokenHash: telegramLinkTokens.tokenHash }).from(telegramLinkTokens)).map((row) => row.tokenHash)).toEqual(["new"]);
  });

  it("disconnects only within the agency", async () => {
    const repo = createTelegramChatRepository(db);
    await repo.createLinkToken(agencyId, "hash-1", minutesFromNow(15), now);
    await connectWith("hash-1");
    const [other] = await db.insert(agencies).values({ name: "Other", slug: "other" }).returning({ id: agencies.id });

    expect(await repo.disconnect(other!.id, chat.id)).toBe(false);
    expect(await repo.disconnect(agencyId, chat.id)).toBe(true);
    expect(await repo.listByAgency(agencyId)).toEqual([]);
  });

  it("starts the cursor at zero and saves where the run stopped", async () => {
    const inbox = createTelegramInbox(db);

    expect(await inbox.withCursor(async (cursor) => ({ nextCursor: 58, value: cursor }))).toBe(0);
    expect(await inbox.withCursor(async (cursor) => ({ nextCursor: cursor, value: cursor }))).toBe(58);
  });

  it("keeps the cursor and the link when handling fails", async () => {
    await createTelegramChatRepository(db).createLinkToken(agencyId, "hash-1", minutesFromNow(15), now);

    await expect(
      createTelegramInbox(db).withCursor(async (_cursor, linker) => {
        await linker.connect("hash-1", chat, now);
        throw new Error("Telegram is down");
      }),
    ).rejects.toThrow("Telegram is down");

    expect(await db.select({ next: telegramBotState.nextUpdateId }).from(telegramBotState).where(eq(telegramBotState.id, 1))).toEqual([{ next: 0 }]);
    expect(await db.select().from(telegramLinkTokens)).toHaveLength(1);
  });
});
