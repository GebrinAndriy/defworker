import type { CertificateRepository } from "@defworker/core";
import { and, asc, eq, isNull, like, lt, or, sql } from "drizzle-orm";
import type { Database } from "../database";
import { sites } from "../schema";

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

    async save(siteId, expiresAt, checkedAt) {
      await db.update(sites).set({ certExpiresAt: expiresAt, certCheckedAt: checkedAt }).where(eq(sites.id, siteId));
    },
  };
}
