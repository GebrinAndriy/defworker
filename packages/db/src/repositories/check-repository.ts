import { RECHECK_SECONDS, type CheckRepository, type NotificationKind } from "@defworker/core";
import { and, asc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, agencyMembers, checks, incidents, notifications, sites, telegramChats, users } from "../schema";
import { fromSiteState, toSiteState } from "./site-state-columns";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

// Everyone in the site's agency gets an email and every chat it connected gets a message. The demo
// agency is skipped: its incidents are real, but nobody is behind its addresses.
async function queueNotifications(tx: Transaction, siteId: string, incidentId: string, kind: NotificationKind) {
  const [site] = await tx.select({ isDemo: agencies.isDemo }).from(sites).innerJoin(agencies, eq(agencies.id, sites.agencyId)).where(eq(sites.id, siteId));
  if (!site || site.isDemo) return;

  const [members, chats] = await Promise.all([
    tx
      .select({ email: users.email })
      .from(sites)
      .innerJoin(agencyMembers, eq(agencyMembers.agencyId, sites.agencyId))
      .innerJoin(users, eq(users.id, agencyMembers.userId))
      .where(eq(sites.id, siteId)),
    tx.select({ chatId: telegramChats.chatId }).from(sites).innerJoin(telegramChats, eq(telegramChats.agencyId, sites.agencyId)).where(eq(sites.id, siteId)),
  ]);
  const rows = [
    ...members.map(({ email }) => ({ incidentId, kind, channel: "email" as const, recipient: email })),
    ...chats.map(({ chatId }) => ({ incidentId, kind, channel: "telegram" as const, recipient: String(chatId) })),
  ];
  if (rows.length === 0) return;
  await tx.insert(notifications).values(rows).onConflictDoNothing();
}

export function createCheckRepository(db: Database): CheckRepository {
  return {
    async claimDue(now, limit) {
      // SKIP LOCKED: a second run passes over the rows the first one is claiming instead of waiting.
      const due = db
        .select({ id: sites.id })
        .from(sites)
        .where(lte(sites.nextCheckAt, now))
        .orderBy(asc(sites.nextCheckAt))
        .limit(limit)
        .for("update", { skipLocked: true });

      const rows = await db
        .update(sites)
        .set({ nextCheckAt: sql`${now.toISOString()}::timestamptz + make_interval(secs => ${sites.checkIntervalSeconds})` })
        .where(inArray(sites.id, due))
        .returning({
          id: sites.id,
          url: sites.url,
          status: sites.status,
          failingSince: sites.failingSince,
          recoveringSince: sites.recoveringSince,
          failureCause: sites.failureCause,
        });
      return rows.map((row) => ({ id: row.id, url: row.url, state: toSiteState(row) }));
    },

    async saveBatch(checked) {
      if (checked.length === 0) return;
      await db.transaction(async (tx) => {
        await tx.insert(checks).values(
          checked.map(({ check }) => ({
            siteId: check.siteId,
            checkedAt: check.checkedAt,
            outcome: check.outcome,
            failure: check.outcome === "down" ? check.failure : null,
            statusCode: check.statusCode,
            responseMs: check.responseMs,
          })),
        );

        for (const { check, change } of checked) {
          const recheckAt = new Date(check.checkedAt.getTime() + RECHECK_SECONDS * 1000);
          await tx
            .update(sites)
            .set({ ...fromSiteState(change.state), ...(change.recheckSoon ? { nextCheckAt: recheckAt } : {}) })
            .where(eq(sites.id, check.siteId));

          if (change.event?.type === "opened") {
            const [opened] = await tx
              .insert(incidents)
              .values({ siteId: check.siteId, startedAt: change.event.startedAt, cause: change.event.cause })
              .onConflictDoNothing()
              .returning({ id: incidents.id });
            if (opened) await queueNotifications(tx, check.siteId, opened.id, "incident_opened");
          } else if (change.event?.type === "resolved") {
            const [resolved] = await tx
              .update(incidents)
              .set({ resolvedAt: change.event.resolvedAt })
              .where(and(eq(incidents.siteId, check.siteId), isNull(incidents.resolvedAt)))
              .returning({ id: incidents.id });
            if (resolved) await queueNotifications(tx, check.siteId, resolved.id, "incident_resolved");
          }
        }
      });
    },
  };
}
