import { RECHECK_SECONDS, type CheckRepository } from "@defworker/core";
import { and, asc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import type { Database } from "../database";
import { checks, incidents, sites } from "../schema";
import { fromSiteState, toSiteState } from "./site-state-columns";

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

      const rows = await db
        .update(sites)
        .set({ nextCheckAt: sql`${now.toISOString()}::timestamptz + make_interval(secs => ${sites.checkIntervalSeconds})` })
        .where(inArray(sites.id, due))
        .returning({
          id: sites.id,
          url: sites.url,
          status: sites.status,
          failingSince: sites.failingSince,
          recoveringSince: sites.recoveringSince,
          failureCause: sites.failureCause,
        });
      return rows.map((row) => ({ id: row.id, url: row.url, state: toSiteState(row) }));
    },

    async saveBatch(checked) {
      if (checked.length === 0) return;
      await db.transaction(async (tx) => {
        await tx.insert(checks).values(
          checked.map(({ check }) => ({
            siteId: check.siteId,
            checkedAt: check.checkedAt,
            outcome: check.outcome,
            failure: check.outcome === "down" ? check.failure : null,
            statusCode: check.statusCode,
            responseMs: check.responseMs,
          })),
        );

        for (const { check, change } of checked) {
          const recheckAt = new Date(check.checkedAt.getTime() + RECHECK_SECONDS * 1000);
          await tx
            .update(sites)
            .set({ ...fromSiteState(change.state), ...(change.recheckSoon ? { nextCheckAt: recheckAt } : {}) })
            .where(eq(sites.id, check.siteId));

          if (change.event?.type === "opened") {
            await tx.insert(incidents).values({ siteId: check.siteId, startedAt: change.event.startedAt, cause: change.event.cause }).onConflictDoNothing();
          } else if (change.event?.type === "resolved") {
            await tx
              .update(incidents)
              .set({ resolvedAt: change.event.resolvedAt })
              .where(and(eq(incidents.siteId, check.siteId), isNull(incidents.resolvedAt)));
          }
        }
      });
    },
  };
}
