const DAY_MS = 24 * 60 * 60 * 1000;

// Checks feed the last-30 chart and, later, weekly reports; outages are read from incidents instead.
export const RETENTION_DAYS = { checks: 30, notifications: 30, resolvedIncidents: 400, speedResults: 180 } as const;
export const CHECK_DELETE_BATCH = 5_000;
export const MAX_CHECK_BATCHES = 20;

export interface RetentionRepository {
  deleteExpiredSessions(now: Date): Promise<number>;
  deleteExpiredSignUps(now: Date): Promise<number>;
  deleteExpiredPasswordResets(now: Date): Promise<number>;
  deleteExpiredReportEmailLinks(now: Date): Promise<number>;
  deleteExpiredTelegramLinks(now: Date): Promise<number>;
  deleteNotificationsCreatedBefore(before: Date): Promise<number>;
  deleteIncidentsResolvedBefore(before: Date): Promise<number>;
  deleteChecksBefore(before: Date, limit: number): Promise<number>;
  deleteSpeedResultsBefore(before: Date): Promise<number>;
}

export type RetentionSummary = {
  sessions: number;
  signUps: number;
  passwordResets: number;
  reportEmailLinks: number;
  telegramLinks: number;
  notifications: number;
  incidents: number;
  checks: number;
  speedResults: number;
};

const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS);

export async function runRetention(repo: RetentionRepository, now: Date): Promise<RetentionSummary> {
  // Small batches keep each delete short; what is left over goes on the next day's run.
  let checks = 0;
  for (let batch = 0; batch < MAX_CHECK_BATCHES; batch++) {
    const deleted = await repo.deleteChecksBefore(daysBefore(now, RETENTION_DAYS.checks), CHECK_DELETE_BATCH);
    checks += deleted;
    if (deleted < CHECK_DELETE_BATCH) break;
  }
  return {
    sessions: await repo.deleteExpiredSessions(now),
    signUps: await repo.deleteExpiredSignUps(now),
    passwordResets: await repo.deleteExpiredPasswordResets(now),
    reportEmailLinks: await repo.deleteExpiredReportEmailLinks(now),
    telegramLinks: await repo.deleteExpiredTelegramLinks(now),
    notifications: await repo.deleteNotificationsCreatedBefore(daysBefore(now, RETENTION_DAYS.notifications)),
    incidents: await repo.deleteIncidentsResolvedBefore(daysBefore(now, RETENTION_DAYS.resolvedIncidents)),
    checks,
    speedResults: await repo.deleteSpeedResultsBefore(daysBefore(now, RETENTION_DAYS.speedResults)),
  };
}
