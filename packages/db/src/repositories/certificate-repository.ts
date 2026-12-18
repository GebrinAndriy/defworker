import type { CertificateRepository } from "@defworker/core";
import { and, asc, eq, isNull, like, lt, or, sql } from "drizzle-orm";
import type { Database } from "../database";
import { notifications, sites } from "../schema";
import { siteRecipients } from "./notification-recipients";

export function createCertificateRepository(db: Database): CertificateRepository {
  return {
    async dueForCheck(checkedBefore, limit) {
      return db
        .select({ siteId: sites.id, url: sites.url })
        .from(sites)
        .where(and(like(sites.url, "https://%"), or(isNull(sites.certCheckedAt), lt(sites.certCheckedAt, checkedBefore))))
        .orderBy(sql`${sites.certCheckedAt} asc nulls first`, asc(sites.id))
        .limit(limit);
    },

    async save(siteId, expiresAt, checkedAt, alert) {
      await db.transaction(async (tx) => {
        await tx.update(sites).set({ certExpiresAt: expiresAt, certCheckedAt: checkedAt }).where(eq(sites.id, siteId));
        if (!alert || !expiresAt) return;
        const recipients = await siteRecipients(tx, siteId);
        if (recipients.length === 0) return;
        // The unique index on site, expiry date and kind makes the daily re-check a no-op once queued.
        await tx
          .insert(notifications)
          .values(recipients.map((to) => ({ siteId, certExpiresAt: expiresAt, kind: alert, ...to })))
          .onConflictDoNothing();
      });
    },
  };
}
