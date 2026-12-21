import type { PasswordResetRepository } from "@defworker/core";
import { eq } from "drizzle-orm";
import type { Database } from "../database";
import { passwordResets } from "../schema";

export function createPasswordResetRepository(db: Database): PasswordResetRepository {
  return {
    async save(reset) {
      await db.insert(passwordResets).values(reset);
    },

    async consume(tokenHash, now) {
      // DELETE ... RETURNING: two clicks on the same link cannot both get the row.
      const [row] = await db.delete(passwordResets).where(eq(passwordResets.tokenHash, tokenHash)).returning();
      if (!row) return null;
      // Any older link of the same user stops working too.
      await db.delete(passwordResets).where(eq(passwordResets.userId, row.userId));
      return row.expiresAt.getTime() > now.getTime() ? { userId: row.userId } : null;
    },
  };
}
