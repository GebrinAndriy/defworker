import type { RetentionRepository } from "@defworker/core";
import { and, inArray, isNotNull, lt, lte } from "drizzle-orm";
import type { Database } from "../database";
import { checks, incidents, notifications, passwordResets, pendingSignUps, reportEmailConfirmations, sessions, speedResults, telegramLinkTokens } from "../schema";

export function createRetentionRepository(db: Database): RetentionRepository {
  const count = (rows: unknown[]) => rows.length;
  return {
    async deleteExpiredSessions(now) {
      return count(await db.delete(sessions).where(lte(sessions.expiresAt, now)).returning({ key: sessions.tokenHash }));
    },

    async deleteExpiredSignUps(now) {
      return count(await db.delete(pendingSignUps).where(lte(pendingSignUps.expiresAt, now)).returning({ key: pendingSignUps.tokenHash }));
    },

    async deleteExpiredPasswordResets(now) {
      return count(await db.delete(passwordResets).where(lte(passwordResets.expiresAt, now)).returning({ key: passwordResets.tokenHash }));
    },

    async deleteExpiredReportEmailLinks(now) {
      return count(await db.delete(reportEmailConfirmations).where(lte(reportEmailConfirmations.expiresAt, now)).returning({ key: reportEmailConfirmations.tokenHash }));
    },

    async deleteExpiredTelegramLinks(now) {
      return count(await db.delete(telegramLinkTokens).where(lte(telegramLinkTokens.expiresAt, now)).returning({ key: telegramLinkTokens.tokenHash }));
    },

    async deleteNotificationsCreatedBefore(before) {
      return count(await db.delete(notifications).where(lt(notifications.createdAt, before)).returning({ id: notifications.id }));
    },

    async deleteIncidentsResolvedBefore(before) {
      return count(await db.delete(incidents).where(and(isNotNull(incidents.resolvedAt), lt(incidents.resolvedAt, before))).returning({ id: incidents.id }));
    },

    async deleteChecksBefore(before, limit) {
      const batch = db.select({ id: checks.id }).from(checks).where(lt(checks.checkedAt, before)).limit(limit);
      return count(await db.delete(checks).where(inArray(checks.id, batch)).returning({ id: checks.id }));
    },

    async deleteSpeedResultsBefore(before) {
      return count(await db.delete(speedResults).where(lt(speedResults.measuredAt, before)).returning({ siteId: speedResults.siteId }));
    },
  };
}
