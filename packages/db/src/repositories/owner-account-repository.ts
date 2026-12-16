import { AgencySlugTakenError, EmailTakenError, type OwnerAccountRepository } from "@defworker/core";
import type { Database } from "../database";
import { agencies, agencyMembers, users } from "../schema";

export function createOwnerAccountRepository(db: Database): OwnerAccountRepository {
  return {
    async createOwner({ email, passwordHash, agency }) {
      return db.transaction(async (tx) => {
        const [user] = await tx
          .insert(users)
          .values({ email, passwordHash })
          .onConflictDoNothing({ target: users.email })
          .returning({ id: users.id });
        if (!user) throw new EmailTakenError();

        const [created] = await tx
          .insert(agencies)
          .values(agency)
          .onConflictDoNothing({ target: agencies.slug })
          .returning({ id: agencies.id });
        if (!created) throw new AgencySlugTakenError(agency.slug);

        await tx.insert(agencyMembers).values({ agencyId: created.id, userId: user.id, role: "owner" });
        return { userId: user.id };
      });
    },
  };
}
