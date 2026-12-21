import type { ReportEmailRepository } from "@defworker/core";
import { and, eq } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, clients, reportEmailConfirmations } from "../schema";

export function createReportEmailRepository(db: Database): ReportEmailRepository {
  return {
    async findClient(agencyId, clientId) {
      const [client] = await db
        .select({ name: clients.name, reportEmail: clients.reportEmail })
        .from(clients)
        .where(and(eq(clients.agencyId, agencyId), eq(clients.id, clientId)));
      return client ?? null;
    },

    async savePending(pending) {
      await db
        .insert(reportEmailConfirmations)
        .values(pending)
        .onConflictDoUpdate({ target: reportEmailConfirmations.clientId, set: { tokenHash: pending.tokenHash, email: pending.email, expiresAt: pending.expiresAt, createdAt: new Date() } });
    },

    async confirm(tokenHash, now) {
      return db.transaction(async (tx) => {
        // DELETE ... RETURNING: of two clicks on one link, only one gets the row.
        const [link] = await tx.delete(reportEmailConfirmations).where(eq(reportEmailConfirmations.tokenHash, tokenHash)).returning();
        if (!link || link.expiresAt.getTime() <= now.getTime()) return null;

        const [client] = await tx.update(clients).set({ reportEmail: link.email }).where(eq(clients.id, link.clientId)).returning({ name: clients.name, agencyId: clients.agencyId });
        if (!client) return null;
        const [agency] = await tx.select({ name: agencies.name }).from(agencies).where(eq(agencies.id, client.agencyId));
        return { agencyName: agency?.name ?? "", clientName: client.name, email: link.email };
      });
    },

    async turnOff(agencyId, clientId) {
      return db.transaction(async (tx) => {
        const updated = await tx
          .update(clients)
          .set({ reportEmail: null })
          .where(and(eq(clients.agencyId, agencyId), eq(clients.id, clientId)))
          .returning({ id: clients.id });
        if (updated.length === 0) return false;
        await tx.delete(reportEmailConfirmations).where(eq(reportEmailConfirmations.clientId, clientId));
        return true;
      });
    },
  };
}
