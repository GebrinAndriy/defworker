import type { SpeedRepository, SpeedResult } from "@defworker/core";
import { and, asc, eq, gte, inArray, isNull, max, or, sql } from "drizzle-orm";
import type { Database } from "../database";
import { sites, speedResults } from "../schema";

export interface SpeedHistoryReader {
  // Runs since `since` for the agency's sites, oldest first, keyed by site id.
  historyByAgency(agencyId: string, since: Date): Promise<Map<string, SpeedResult[]>>;
}

export function createSpeedRepository(db: Database): SpeedRepository & SpeedHistoryReader {
  return {
    async dueForCheck(measuredBefore, limit) {
      const last = db.select({ siteId: speedResults.siteId, at: max(speedResults.measuredAt).as("at") }).from(speedResults).groupBy(speedResults.siteId).as("last");
      return db
        .select({ siteId: sites.id, url: sites.url })
        .from(sites)
        .leftJoin(last, eq(last.siteId, sites.id))
        // The aggregate has no column type to encode a Date with, and postgres-js refuses a raw Date.
        .where(or(isNull(last.at), sql`${last.at} < ${measuredBefore.toISOString()}`))
        .orderBy(sql`${last.at} asc nulls first`, asc(sites.createdAt))
        .limit(limit);
    },

    async save(siteId, measuredAt, measurement) {
      await db
        .insert(speedResults)
        .values({ siteId, measuredAt, score: measurement?.score ?? null, lcpMs: measurement?.lcpMs ?? null })
        .onConflictDoNothing();
    },

    async historyByAgency(agencyId, since) {
      const agencySites = db.select({ id: sites.id }).from(sites).where(eq(sites.agencyId, agencyId));
      const rows = await db
        .select({ siteId: speedResults.siteId, measuredAt: speedResults.measuredAt, score: speedResults.score, lcpMs: speedResults.lcpMs })
        .from(speedResults)
        .where(and(inArray(speedResults.siteId, agencySites), gte(speedResults.measuredAt, since)))
        .orderBy(asc(speedResults.measuredAt));
      const history = new Map<string, SpeedResult[]>();
      for (const { siteId, ...result } of rows) history.set(siteId, [...(history.get(siteId) ?? []), result]);
      return history;
    },
  };
}
