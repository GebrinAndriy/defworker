import type { SiteRepository } from "@defworker/core";
import { and, asc, count, eq } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, clients, sites } from "../schema";

const columns = {
  id: sites.id,
  agencyId: sites.agencyId,
  clientId: sites.clientId,
  name: sites.name,
  url: sites.url,
  checkIntervalSeconds: sites.checkIntervalSeconds,
};

export function createSiteRepository(db: Database): SiteRepository {
  return {
    async createWithinLimit(site, limit) {
      return db.transaction(async (tx) => {
        // Locks the agency row: a second add for the same agency waits here until this one commits.
        await tx.select({ id: agencies.id }).from(agencies).where(eq(agencies.id, site.agencyId)).for("update");

        const [client] = await tx
          .select({ id: clients.id })
          .from(clients)
          .where(and(eq(clients.id, site.clientId), eq(clients.agencyId, site.agencyId)));
        if (!client) return { ok: false, reason: "client_not_found" } as const;

        const [existing] = await tx.select({ total: count() }).from(sites).where(eq(sites.agencyId, site.agencyId));
        if ((existing?.total ?? 0) >= limit) return { ok: false, reason: "limit_reached" } as const;

        const [created] = await tx
          .insert(sites)
          .values(site)
          .onConflictDoNothing({ target: [sites.agencyId, sites.url] })
          .returning(columns);
        if (!created) return { ok: false, reason: "url_taken" } as const;
        return { ok: true, site: created } as const;
      });
    },

    async listByAgency(agencyId) {
      return db.select(columns).from(sites).where(eq(sites.agencyId, agencyId)).orderBy(asc(sites.name));
    },

    async deleteInAgency(agencyId, siteId) {
      const deleted = await db
        .delete(sites)
        .where(and(eq(sites.id, siteId), eq(sites.agencyId, agencyId)))
        .returning({ id: sites.id });
      return deleted.length > 0;
    },
  };
}
