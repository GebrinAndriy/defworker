import type { TelegramChatLinker, TelegramChatRepository, TelegramInbox } from "@defworker/core";
import { and, asc, eq, lt } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, telegramBotState, telegramChats, telegramLinkTokens } from "../schema";

type Executor = Database | Parameters<Parameters<Database["transaction"]>[0]>[0];

function createLinker(db: Executor): TelegramChatLinker {
  return {
    async connect(tokenHash, chat, now) {
      const [token] = await db.delete(telegramLinkTokens).where(eq(telegramLinkTokens.tokenHash, tokenHash)).returning();
      if (!token || token.expiresAt <= now) return null;

      await db
        .insert(telegramChats)
        .values({ agencyId: token.agencyId, chatId: chat.id, title: chat.title, connectedAt: now })
        .onConflictDoUpdate({ target: [telegramChats.agencyId, telegramChats.chatId], set: { title: chat.title } });
      const [agency] = await db.select({ name: agencies.name }).from(agencies).where(eq(agencies.id, token.agencyId));
      return agency ? { agencyName: agency.name } : null;
    },
  };
}

export function createTelegramInbox(db: Database): TelegramInbox {
  return {
    async withCursor(handle) {
      await db.insert(telegramBotState).values({}).onConflictDoNothing();
      return db.transaction(async (tx) => {
        // SKIP LOCKED: a run that finds the cursor taken leaves the updates to the run holding it.
        const [state] = await tx.select().from(telegramBotState).for("update", { skipLocked: true });
        if (!state) return null;

        const { nextCursor, value } = await handle(state.nextUpdateId, createLinker(tx));
        await tx.update(telegramBotState).set({ nextUpdateId: nextCursor }).where(eq(telegramBotState.id, state.id));
        return value;
      });
    },
  };
}

export function createTelegramChatRepository(db: Database): TelegramChatRepository {
  return {
    async createLinkToken(agencyId, tokenHash, expiresAt, now) {
      await db.delete(telegramLinkTokens).where(and(eq(telegramLinkTokens.agencyId, agencyId), lt(telegramLinkTokens.expiresAt, now)));
      await db.insert(telegramLinkTokens).values({ agencyId, tokenHash, expiresAt });
    },

    async isLinkPending(agencyId, tokenHash) {
      const [link] = await db
        .select({ tokenHash: telegramLinkTokens.tokenHash })
        .from(telegramLinkTokens)
        .where(and(eq(telegramLinkTokens.agencyId, agencyId), eq(telegramLinkTokens.tokenHash, tokenHash)));
      return Boolean(link);
    },

    async listByAgency(agencyId) {
      return db
        .select({ chatId: telegramChats.chatId, title: telegramChats.title, connectedAt: telegramChats.connectedAt })
        .from(telegramChats)
        .where(eq(telegramChats.agencyId, agencyId))
        .orderBy(asc(telegramChats.connectedAt));
    },

    async disconnect(agencyId, chatId) {
      const removed = await db
        .delete(telegramChats)
        .where(and(eq(telegramChats.agencyId, agencyId), eq(telegramChats.chatId, chatId)))
        .returning({ chatId: telegramChats.chatId });
      return removed.length > 0;
    },
  };
}
