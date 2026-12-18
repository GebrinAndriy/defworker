import type { ReportRepository } from "@defworker/core";
import { and, asc, desc, eq, gt, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, checks, clients, incidents, sites } from "../schema";

export function createReportRepository(db: Database): ReportRepository {
  return {
    async find(agencyId, clientId, { start, end }) {
      const [client] = await db
        .select({ clientName: clients.name, agencyName: agencies.name })
        .from(clients)
        .innerJoin(agencies, eq(agencies.id, clients.agencyId))
        .where(and(eq(clients.id, clientId), eq(clients.agencyId, agencyId)));
      if (!client) return null;

      const clientSites = await db
        .select({ id: sites.id, name: sites.name, url: sites.url, monitoredSince: sites.createdAt, certExpiresAt: sites.certExpiresAt })
        .from(sites)
        .where(eq(sites.clientId, clientId))
        .orderBy(asc(sites.name));
      const siteIds = clientSites.map((site) => site.id);
      if (siteIds.length === 0) return { ...client, sites: [], outages: [] };

      const [outages, responses] = await Promise.all([
        db
          .select({ siteId: incidents.siteId, startedAt: incidents.startedAt, resolvedAt: incidents.resolvedAt, cause: incidents.cause })
          .from(incidents)
          .where(and(inArray(incidents.siteId, siteIds), lt(incidents.startedAt, end), or(isNull(incidents.resolvedAt), gt(incidents.resolvedAt, start))))
          .orderBy(desc(incidents.startedAt)),
        db
          .select({ siteId: checks.siteId, avgMs: sql<number>`round(avg(${checks.responseMs}))::int` })
          .from(checks)
          .where(and(inArray(checks.siteId, siteIds), eq(checks.outcome, "up"), gte(checks.checkedAt, start), lt(checks.checkedAt, end)))
          .groupBy(checks.siteId),
      ]);
      const avg = new Map(responses.map((row) => [row.siteId, row.avgMs]));
      return { ...client, sites: clientSites.map((site) => ({ ...site, avgResponseMs: avg.get(site.id) ?? null })), outages };
    },
  };
}
