import { AgencySlugTakenError, type AgencyRepository } from "@defworker/core";
import { eq } from "drizzle-orm";
import type { Database } from "../database";
import { agencies } from "../schema";

export function createAgencyRepository(db: Database): AgencyRepository {
  return {
    async create({ name, slug }) {
      // ON CONFLICT instead of a pre-check: two sign-ups racing for one slug cannot both pass.
      const [created] = await db
        .insert(agencies)
        .values({ name, slug })
        .onConflictDoNothing({ target: agencies.slug })
        .returning();
      if (!created) throw new AgencySlugTakenError(slug);
      return created;
    },

    async findBySlug(slug) {
      const [agency] = await db.select().from(agencies).where(eq(agencies.slug, slug)).limit(1);
      return agency ?? null;
    },
  };
}
