import type { CheckRepository } from "@defworker/core";
import { asc, inArray, lte, sql } from "drizzle-orm";
import type { Database } from "../database";
import { checks, sites } from "../schema";

export function createCheckRepository(db: Database): CheckRepository {
  return {
    async claimDue(now, limit) {
      // SKIP LOCKED: a second run passes over the rows the first one is claiming instead of waiting.
      const due = db
        .select({ id: sites.id })
        .from(sites)
        .where(lte(sites.nextCheckAt, now))
        .orderBy(asc(sites.nextCheckAt))
        .limit(limit)
        .for("update", { skipLocked: true });

      return db
        .update(sites)
        .set({ nextCheckAt: sql`${now.toISOString()}::timestamptz + make_interval(secs => ${sites.checkIntervalSeconds})` })
        .where(inArray(sites.id, due))
        .returning({ id: sites.id, url: sites.url });
    },

    async record(results) {
      if (results.length === 0) return;
      await db.insert(checks).values(
        results.map((result) => ({
          siteId: result.siteId,
          checkedAt: result.checkedAt,
          outcome: result.outcome,
          failure: result.outcome === "down" ? result.failure : null,
          statusCode: result.statusCode,
          responseMs: result.responseMs,
        })),
      );
    },
  };
}
