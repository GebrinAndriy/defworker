import type { CreateSiteResult, NewSite, SiteRepository } from "@defworker/core";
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

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

// Throwing rolls the transaction back, which also undoes a client created in it.
class SiteRefused extends Error {
  constructor(readonly result: Exclude<CreateSiteResult, { ok: true }>) {
    super(result.reason);
  }
}

export function createSiteRepository(db: Database): SiteRepository {
  async function insertWithinLimit(site: Omit<NewSite, "clientId">, limit: number, pickClient: (tx: Transaction) => Promise<string | null>): Promise<CreateSiteResult> {
    try {
      return await db.transaction(async (tx) => {
        // Locks the agency row: a second add for the same agency waits here until this one commits.
        await tx.select({ id: agencies.id }).from(agencies).where(eq(agencies.id, site.agencyId)).for("update");

        const [existing] = await tx.select({ total: count() }).from(sites).where(eq(sites.agencyId, site.agencyId));
        if ((existing?.total ?? 0) >= limit) throw new SiteRefused({ ok: false, reason: "limit_reached" });

        const clientId = await pickClient(tx);
        if (!clientId) throw new SiteRefused({ ok: false, reason: "client_not_found" });

        const [created] = await tx
          .insert(sites)
          .values({ ...site, clientId })
          .onConflictDoNothing({ target: [sites.agencyId, sites.url] })
          .returning(columns);
        if (!created) throw new SiteRefused({ ok: false, reason: "url_taken" });
        return { ok: true, site: created } as const;
      });
    } catch (error) {
      if (error instanceof SiteRefused) return error.result;
      throw error;
    }
  }

  return {
    async createWithinLimit({ clientId, ...site }, limit) {
      return insertWithinLimit(site, limit, async (tx) => {
        const [client] = await tx
          .select({ id: clients.id })
          .from(clients)
          .where(and(eq(clients.id, clientId), eq(clients.agencyId, site.agencyId)));
        return client?.id ?? null;
      });
    },

    async createWithNewClient(site, clientName, limit, clientLimit) {
      return insertWithinLimit(site, limit, async (tx) => {
        // Counted under the same agency lock, so two parallel adds cannot pass this limit either.
        const [existing] = await tx.select({ total: count() }).from(clients).where(eq(clients.agencyId, site.agencyId));
        if ((existing?.total ?? 0) >= clientLimit) throw new SiteRefused({ ok: false, reason: "client_limit_reached" });
        const [client] = await tx.insert(clients).values({ agencyId: site.agencyId, name: clientName }).returning({ id: clients.id });
        return client?.id ?? null;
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
