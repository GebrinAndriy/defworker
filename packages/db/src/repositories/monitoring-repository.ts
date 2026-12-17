import type { MonitoringRepository } from "@defworker/core";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import type { Database } from "../database";
import { checks, incidents, sites } from "../schema";

export function createMonitoringRepository(db: Database): MonitoringRepository {
  return {
    async healthByAgency(agencyId) {
      const [agencySites, lastChecks] = await Promise.all([
        db.select({ id: sites.id, status: sites.status, createdAt: sites.createdAt }).from(sites).where(eq(sites.agencyId, agencyId)),
        // DISTINCT ON reads one row per site from the (site_id, checked_at desc) index.
        db
          .selectDistinctOn([checks.siteId], {
            siteId: checks.siteId,
            checkedAt: checks.checkedAt,
            outcome: checks.outcome,
            failure: checks.failure,
            statusCode: checks.statusCode,
            responseMs: checks.responseMs,
          })
          .from(checks)
          .innerJoin(sites, eq(sites.id, checks.siteId))
          .where(eq(sites.agencyId, agencyId))
          .orderBy(checks.siteId, desc(checks.checkedAt)),
      ]);

      const lastBySite = new Map(lastChecks.map(({ siteId, ...check }) => [siteId, check]));
      return agencySites.map((site) => ({
        siteId: site.id,
        status: site.status,
        monitoredSince: site.createdAt,
        lastCheck: lastBySite.get(site.id) ?? null,
      }));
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
        })
        .from(incidents)
        .innerJoin(sites, eq(sites.id, incidents.siteId))
        .where(and(eq(sites.agencyId, agencyId), or(isNull(incidents.resolvedAt), gt(incidents.resolvedAt, since))))
        .orderBy(desc(incidents.startedAt));
    },
  };
}
