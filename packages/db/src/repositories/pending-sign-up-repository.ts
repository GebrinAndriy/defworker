import type { PendingSignUpRepository } from "@defworker/core";
import { eq, lte } from "drizzle-orm";
import type { Database } from "../database";
import { pendingSignUps } from "../schema";

export function createPendingSignUpRepository(db: Database): PendingSignUpRepository {
  return {
    async save(signUp) {
      await db.insert(pendingSignUps).values(signUp);
    },

    async consume(tokenHash, now) {
      // DELETE ... RETURNING: two clicks on the same link cannot both get the row.
      const [row] = await db.delete(pendingSignUps).where(eq(pendingSignUps.tokenHash, tokenHash)).returning();
      if (!row || row.expiresAt.getTime() <= now.getTime()) return null;
      return { email: row.email, passwordHash: row.passwordHash, agencyName: row.agencyName };
    },

    async deleteExpired(now) {
      const deleted = await db.delete(pendingSignUps).where(lte(pendingSignUps.expiresAt, now)).returning({ tokenHash: pendingSignUps.tokenHash });
      return deleted.length;
    },
  };
}
