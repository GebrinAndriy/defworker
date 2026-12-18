import type { SessionRepository } from "@defworker/core";
import { eq } from "drizzle-orm";
import type { Database } from "../database";
import { sessions } from "../schema";

export function createSessionRepository(db: Database): SessionRepository {
  return {
    async create(tokenHash, { userId, expiresAt }) {
      await db.insert(sessions).values({ tokenHash, userId, expiresAt });
    },

    async find(tokenHash) {
      const [session] = await db
        .select({ userId: sessions.userId, expiresAt: sessions.expiresAt })
        .from(sessions)
        .where(eq(sessions.tokenHash, tokenHash))
        .limit(1);
      return session ?? null;
    },

    async delete(tokenHash) {
      await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
    },
  };
}
