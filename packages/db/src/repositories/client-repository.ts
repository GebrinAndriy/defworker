import type { ClientRepository } from "@defworker/core";
import { and, asc, eq, sql } from "drizzle-orm";
import type { Database } from "../database";
import { clients } from "../schema";

const columns = { id: clients.id, agencyId: clients.agencyId, name: clients.name, statusSlug: clients.statusSlug, reportEmail: clients.reportEmail };

export function createClientRepository(db: Database): ClientRepository {
  return {
    async create(client) {
      const [created] = await db.insert(clients).values(client).returning(columns);
      if (!created) throw new Error("Insert returned no client");
      return created;
    },

    async listByAgency(agencyId) {
      return db.select(columns).from(clients).where(eq(clients.agencyId, agencyId)).orderBy(asc(clients.name));
    },

    async setReportEmail(agencyId, clientId, email) {
      const updated = await db
        .update(clients)
        .set({ reportEmail: email })
        .where(and(eq(clients.agencyId, agencyId), eq(clients.id, clientId)))
        .returning({ id: clients.id });
      return updated.length > 0;
    },

    async setStatusSlug(agencyId, clientId, slug) {
      const sameAgencyClient = and(eq(clients.agencyId, agencyId), eq(clients.id, clientId));
      // The slug is skipped when another client of the agency has it; the unique constraint still guards a race.
      const free = slug === null ? sql`true` : sql`not exists (select 1 from ${clients} where ${clients.agencyId} = ${agencyId} and ${clients.statusSlug} = ${slug} and ${clients.id} <> ${clientId})`;
      const updated = await db.update(clients).set({ statusSlug: slug }).where(and(sameAgencyClient, free)).returning({ id: clients.id });
      if (updated.length > 0) return "ok";

      const [exists] = await db.select({ id: clients.id }).from(clients).where(sameAgencyClient);
      return exists ? "taken" : "not_found";
    },
  };
}
