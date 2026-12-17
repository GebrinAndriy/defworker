import type { ClientRepository } from "@defworker/core";
import { asc, eq } from "drizzle-orm";
import type { Database } from "../database";
import { clients } from "../schema";

const columns = { id: clients.id, agencyId: clients.agencyId, name: clients.name };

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
  };
}
