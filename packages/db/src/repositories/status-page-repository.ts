import type { StatusPageRepository } from "@defworker/core";
import { and, asc, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, clients, incidents, sites } from "../schema";

export function createStatusPageRepository(db: Database): StatusPageRepository {
  return {
    async find(agencySlug, statusSlug, since) {
      // Only a client whose page is on has a status slug, so a switched-off page is simply not found.
      const [client] = await db
        .select({ id: clients.id, name: clients.name })
        .from(clients)
        .innerJoin(agencies, eq(agencies.id, clients.agencyId))
        .where(and(eq(agencies.slug, agencySlug), eq(clients.statusSlug, statusSlug)));
      if (!client) return null;

      const clientSites = await db
        .select({ id: sites.id, name: sites.name, url: sites.url, status: sites.status, monitoredSince: sites.createdAt })
        .from(sites)
        .where(eq(sites.clientId, client.id))
        .orderBy(asc(sites.name));

      const siteIds = clientSites.map((site) => site.id);
      const outages =
        siteIds.length === 0
          ? []
          : await db
              .select({ siteId: incidents.siteId, startedAt: incidents.startedAt, resolvedAt: incidents.resolvedAt, cause: incidents.cause })
              .from(incidents)
              .where(and(inArray(incidents.siteId, siteIds), or(isNull(incidents.resolvedAt), gt(incidents.resolvedAt, since))))
              .orderBy(desc(incidents.startedAt));

      return { clientName: client.name, sites: clientSites, incidents: outages };
    },
  };
}
