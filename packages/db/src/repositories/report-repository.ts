import type { ReportRepository } from "@defworker/core";
import { and, asc, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, agencyMembers, checks, clients, incidents, sites, speedResults, users } from "../schema";

export function createReportRepository(db: Database): ReportRepository {
  return {
    async find(agencyId, clientId, { start, end }) {
      const [found] = await db
        .select({ clientName: clients.name, agencyName: agencies.name, agencySlug: agencies.slug, statusSlug: clients.statusSlug })
        .from(clients)
        .innerJoin(agencies, eq(agencies.id, clients.agencyId))
        .where(and(eq(clients.id, clientId), eq(clients.agencyId, agencyId)));
      if (!found) return null;
      const [owner] = await db
        .select({ email: users.email })
        .from(agencyMembers)
        .innerJoin(users, eq(users.id, agencyMembers.userId))
        .where(and(eq(agencyMembers.agencyId, agencyId), eq(agencyMembers.role, "owner")))
        .orderBy(asc(agencyMembers.createdAt))
        .limit(1);
      const client = {
        clientName: found.clientName,
        agencyName: found.agencyName,
        ownerEmail: owner?.email ?? null,
        statusPath: found.statusSlug ? `/status/${found.agencySlug}/${found.statusSlug}` : null,
      };

      const clientSites = await db
        .select({ id: sites.id, name: sites.name, url: sites.url, monitoredSince: sites.createdAt, certExpiresAt: sites.certExpiresAt })
        .from(sites)
        .where(eq(sites.clientId, clientId))
        .orderBy(asc(sites.name));
      const siteIds = clientSites.map((site) => site.id);
      if (siteIds.length === 0) return { ...client, sites: [], outages: [] };

      const [outages, responses, speeds] = await Promise.all([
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
        db
          .selectDistinctOn([speedResults.siteId], { siteId: speedResults.siteId, score: speedResults.score })
          .from(speedResults)
          .where(and(inArray(speedResults.siteId, siteIds), isNotNull(speedResults.score), lt(speedResults.measuredAt, end)))
          .orderBy(speedResults.siteId, desc(speedResults.measuredAt)),
      ]);
      const avg = new Map(responses.map((row) => [row.siteId, row.avgMs]));
      const speed = new Map(speeds.map((row) => [row.siteId, row.score]));
      return { ...client, sites: clientSites.map((site) => ({ ...site, avgResponseMs: avg.get(site.id) ?? null, speedScore: speed.get(site.id) ?? null })), outages };
    },
  };
}
