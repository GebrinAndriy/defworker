import { EmailTakenError, type UserRepository } from "@defworker/core";
import { eq } from "drizzle-orm";
import type { Database } from "../database";
import { sessions, users } from "../schema";

export function createUserRepository(db: Database): UserRepository {
  return {
    async create({ email, passwordHash }) {
      const [created] = await db
        .insert(users)
        .values({ email, passwordHash })
        .onConflictDoNothing({ target: users.email })
        .returning({ id: users.id });
      if (!created) throw new EmailTakenError();
      return created;
    },

    async findByEmail(email) {
      const [user] = await db
        .select({ id: users.id, email: users.email, passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      return user ?? null;
    },

    async findById(id) {
      const [user] = await db
        .select({ id: users.id, email: users.email, passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);
      return user ?? null;
    },

    async replacePassword(userId, passwordHash) {
      await db.transaction(async (tx) => {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
        await tx.delete(sessions).where(eq(sessions.userId, userId));
      });
    },
  };
}
