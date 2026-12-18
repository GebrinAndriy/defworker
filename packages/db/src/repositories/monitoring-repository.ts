import { RECENT_CHECKS, type LastCheck, type MonitoringRepository } from "@defworker/core";
import { and, desc, eq, exists, gt, isNull, or, sql } from "drizzle-orm";
import type { Database } from "../database";
import { checks, incidents, sites, users } from "../schema";

export function createMonitoringRepository(db: Database): MonitoringRepository {
  return {
    async healthByAgency(agencyId) {
      // A lateral join reads only the newest checks of each site from the (site_id, checked_at desc) index.
      const recent = db
        .select({ checkedAt: checks.checkedAt, outcome: checks.outcome, failure: checks.failure, statusCode: checks.statusCode, responseMs: checks.responseMs })
        .from(checks)
        .where(eq(checks.siteId, sites.id))
        .orderBy(desc(checks.checkedAt))
        .limit(RECENT_CHECKS)
        .as("recent");

      const [agencySites, recentRows] = await Promise.all([
        db.select({ id: sites.id, status: sites.status, createdAt: sites.createdAt, certExpiresAt: sites.certExpiresAt }).from(sites).where(eq(sites.agencyId, agencyId)),
        db
          .select({ siteId: sites.id, checkedAt: recent.checkedAt, outcome: recent.outcome, failure: recent.failure, statusCode: recent.statusCode, responseMs: recent.responseMs })
          .from(sites)
          .innerJoinLateral(recent, sql`true`)
          .where(eq(sites.agencyId, agencyId)),
      ]);

      const recentBySite = new Map<string, LastCheck[]>();
      for (const { siteId, ...check } of recentRows) recentBySite.set(siteId, [...(recentBySite.get(siteId) ?? []), check]);

      return agencySites.map((site) => {
        const recentChecks = (recentBySite.get(site.id) ?? []).sort((a, b) => a.checkedAt.getTime() - b.checkedAt.getTime());
        return { siteId: site.id, status: site.status, monitoredSince: site.createdAt, certExpiresAt: site.certExpiresAt, lastCheck: recentChecks.at(-1) ?? null, recentChecks };
      });
    },

    async incidentsSince(agencyId, since) {
      return db
        .select({
          id: incidents.id,
          siteId: incidents.siteId,
          siteName: sites.name,
          startedAt: incidents.startedAt,
          resolvedAt: incidents.resolvedAt,
          cause: incidents.cause,
          acknowledgedAt: incidents.acknowledgedAt,
          acknowledgedBy: users.email,
        })
        .from(incidents)
        .innerJoin(sites, eq(sites.id, incidents.siteId))
        .leftJoin(users, eq(users.id, incidents.acknowledgedBy))
        .where(and(eq(sites.agencyId, agencyId), or(isNull(incidents.resolvedAt), gt(incidents.resolvedAt, since))))
        .orderBy(desc(incidents.startedAt));
    },

    async acknowledge(agencyId, incidentId, userId, at) {
      const ownSite = db.select({ id: sites.id }).from(sites).where(and(eq(sites.id, incidents.siteId), eq(sites.agencyId, agencyId)));
      const updated = await db
        .update(incidents)
        .set({ acknowledgedAt: at, acknowledgedBy: userId })
        .where(and(eq(incidents.id, incidentId), isNull(incidents.resolvedAt), isNull(incidents.acknowledgedAt), exists(ownSite)))
        .returning({ id: incidents.id });
      return updated.length > 0;
    },
  };
}
