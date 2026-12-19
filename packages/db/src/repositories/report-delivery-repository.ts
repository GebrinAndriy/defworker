import { REPORT_CLAIM_TTL_MS, type ReportDeliveryRepository } from "@defworker/core";
import { and, asc, eq, isNotNull, lt, notExists, sql } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, clients, reportDeliveries } from "../schema";

export function createReportDeliveryRepository(db: Database): ReportDeliveryRepository {
  return {
    async due(week, limit) {
      const sent = db
        .select({ one: sql`1` })
        .from(reportDeliveries)
        .where(and(eq(reportDeliveries.clientId, clients.id), eq(reportDeliveries.weekStart, week.start), isNotNull(reportDeliveries.sentAt)));
      const rows = await db
        .select({ clientId: clients.id, agencyId: clients.agencyId, email: clients.reportEmail })
        .from(clients)
        .innerJoin(agencies, eq(agencies.id, clients.agencyId))
        .where(and(isNotNull(clients.reportEmail), eq(agencies.isDemo, false), lt(clients.createdAt, week.end), notExists(sent)))
        .orderBy(asc(clients.createdAt))
        .limit(limit);
      return rows.map((row) => ({ ...row, email: row.email! }));
    },

    async claim(clientId, week, now) {
      // Takes a fresh row, or one whose earlier claim went stale without a send.
      const claimed = await db
        .insert(reportDeliveries)
        .values({ clientId, weekStart: week.start, claimedAt: now })
        .onConflictDoUpdate({
          target: [reportDeliveries.clientId, reportDeliveries.weekStart],
          set: { claimedAt: now },
          setWhere: sql`${reportDeliveries.sentAt} is null and ${reportDeliveries.claimedAt} < ${new Date(now.getTime() - REPORT_CLAIM_TTL_MS).toISOString()}`,
        })
        .returning({ clientId: reportDeliveries.clientId });
      return claimed.length > 0;
    },

    async markSent(clientId, week, sentAt) {
      await db
        .update(reportDeliveries)
        .set({ sentAt })
        .where(and(eq(reportDeliveries.clientId, clientId), eq(reportDeliveries.weekStart, week.start)));
    },
  };
}
