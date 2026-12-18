import type { RateLimitCounter } from "@defworker/core";
import { lte, sql } from "drizzle-orm";
import type { Database } from "../database";
import { rateLimitHits } from "../schema";

export function createRateLimitCounter(db: Database): RateLimitCounter {
  return {
    async hit({ key, windowStart, expiresAt }, now) {
      await db.delete(rateLimitHits).where(lte(rateLimitHits.expiresAt, now));
      // One upsert, so two requests at the same moment cannot both read the old count.
      const [row] = await db
        .insert(rateLimitHits)
        .values({ key, windowStart, expiresAt })
        .onConflictDoUpdate({ target: [rateLimitHits.key, rateLimitHits.windowStart], set: { hits: sql`${rateLimitHits.hits} + 1` } })
        .returning({ hits: rateLimitHits.hits });
      return row!.hits;
    },
  };
}
