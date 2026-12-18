import type { NotificationRepository, PendingNotification } from "@defworker/core";
import { and, asc, eq, inArray, isNull, lt, lte, sql } from "drizzle-orm";
import type { Database } from "../database";
import { incidents, notifications, sites } from "../schema";

export const MAX_ATTEMPTS = 5;
const LEASE_MS = 10 * 60_000;

export function createNotificationRepository(db: Database): NotificationRepository {
  return {
    async claimPending(now, limit, channels) {
      if (channels.length === 0) return [];
      const due = db
        .select({ id: notifications.id })
        .from(notifications)
        .where(and(isNull(notifications.sentAt), inArray(notifications.channel, [...channels]), lte(notifications.nextAttemptAt, now), lt(notifications.attempts, MAX_ATTEMPTS)))
        .orderBy(asc(notifications.createdAt))
        .limit(limit)
        .for("update", { skipLocked: true });

      // The lease doubles as the retry delay: a failed or lost send is tried again 10 minutes later.
      const claimed = await db
        .update(notifications)
        .set({ attempts: sql`${notifications.attempts} + 1`, nextAttemptAt: new Date(now.getTime() + LEASE_MS) })
        .where(inArray(notifications.id, due))
        .returning({ id: notifications.id });
      if (claimed.length === 0) return [];

      const rows = await db
        .select({
          id: notifications.id,
          kind: notifications.kind,
          channel: notifications.channel,
          recipient: notifications.recipient,
          siteName: sites.name,
          siteUrl: sites.url,
          startedAt: incidents.startedAt,
          resolvedAt: incidents.resolvedAt,
          cause: incidents.cause,
          certExpiresAt: notifications.certExpiresAt,
        })
        .from(notifications)
        .leftJoin(incidents, eq(incidents.id, notifications.incidentId))
        .innerJoin(sites, eq(sites.id, sql`coalesce(${notifications.siteId}, ${incidents.siteId})`))
        .where(
          inArray(
            notifications.id,
            claimed.map((row) => row.id),
          ),
        );

      return rows.map(({ kind, startedAt, resolvedAt, cause, certExpiresAt, ...base }): PendingNotification => {
        if (kind === "certificate_expiring" || kind === "certificate_expired") {
          if (!certExpiresAt) throw new Error(`Notification ${base.id} has no certificate date`);
          return { ...base, kind, certExpiresAt };
        }
        if (!startedAt || !cause) throw new Error(`Notification ${base.id} has no incident`);
        if (kind === "incident_opened") return { ...base, kind, startedAt, cause };
        if (!resolvedAt) throw new Error(`Notification ${base.id} is about an incident that is not resolved`);
        return { ...base, kind, startedAt, cause, resolvedAt };
      });
    },

    async markSent(id, sentAt) {
      await db.update(notifications).set({ sentAt, lastError: null }).where(eq(notifications.id, id));
    },

    async markFailed(id, error) {
      await db.update(notifications).set({ lastError: error.slice(0, 500) }).where(eq(notifications.id, id));
    },
  };
}
