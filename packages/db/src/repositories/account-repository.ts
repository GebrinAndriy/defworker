import type { AccountRepository } from "@defworker/core";
import { asc, eq } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, agencyMembers, users } from "../schema";

export function createAccountRepository(db: Database): AccountRepository {
  return {
    async findByUserId(userId) {
      // A user belongs to one agency for now; the oldest membership wins once invites allow more.
      const [row] = await db
        .select({
          userId: users.id,
          email: users.email,
          role: agencyMembers.role,
          agency: { id: agencies.id, name: agencies.name, slug: agencies.slug, isDemo: agencies.isDemo },
        })
        .from(agencyMembers)
        .innerJoin(users, eq(users.id, agencyMembers.userId))
        .innerJoin(agencies, eq(agencies.id, agencyMembers.agencyId))
        .where(eq(agencyMembers.userId, userId))
        .orderBy(asc(agencyMembers.createdAt))
        .limit(1);
      return row ?? null;
    },

    async findDemoUserId() {
      const [row] = await db
        .select({ userId: agencyMembers.userId })
        .from(agencyMembers)
        .innerJoin(agencies, eq(agencies.id, agencyMembers.agencyId))
        .where(eq(agencies.isDemo, true))
        .orderBy(asc(agencyMembers.createdAt))
        .limit(1);
      return row?.userId ?? null;
    },
  };
}
