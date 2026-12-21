import { describe, expect, it, vi } from "vitest";
import { CHECK_DELETE_BATCH, MAX_CHECK_BATCHES, runRetention, type RetentionRepository } from "./retention";

const now = new Date("2026-12-18T03:00:00Z");

function repo(checkBatches: number[]): RetentionRepository {
  return {
    deleteExpiredSessions: vi.fn(async () => 2),
    deleteExpiredSignUps: vi.fn(async () => 1),
    deleteExpiredPasswordResets: vi.fn(async () => 6),
    deleteExpiredReportEmailLinks: vi.fn(async () => 7),
    deleteExpiredTelegramLinks: vi.fn(async () => 0),
    deleteNotificationsCreatedBefore: vi.fn(async () => 4),
    deleteIncidentsResolvedBefore: vi.fn(async () => 3),
    deleteChecksBefore: vi.fn(async () => checkBatches.shift() ?? 0),
    deleteSpeedResultsBefore: vi.fn(async () => 5),
  };
}

describe("runRetention", () => {
  it("deletes each kind of stale row with its own cut-off", async () => {
    const store = repo([120]);

    expect(await runRetention(store, now)).toEqual({ sessions: 2, signUps: 1, passwordResets: 6, reportEmailLinks: 7, telegramLinks: 0, notifications: 4, incidents: 3, checks: 120, speedResults: 5 });
    expect(store.deleteExpiredSessions).toHaveBeenCalledWith(now);
    expect(store.deleteExpiredPasswordResets).toHaveBeenCalledWith(now);
    expect(store.deleteExpiredReportEmailLinks).toHaveBeenCalledWith(now);
    expect(store.deleteChecksBefore).toHaveBeenCalledWith(new Date("2026-11-18T03:00:00Z"), CHECK_DELETE_BATCH);
    expect(store.deleteNotificationsCreatedBefore).toHaveBeenCalledWith(new Date("2026-11-18T03:00:00Z"));
    expect(store.deleteIncidentsResolvedBefore).toHaveBeenCalledWith(new Date("2025-11-13T03:00:00Z"));
    expect(store.deleteSpeedResultsBefore).toHaveBeenCalledWith(new Date("2026-06-21T03:00:00Z"));
  });

  it("keeps deleting checks in batches until a batch comes back short", async () => {
    const store = repo([CHECK_DELETE_BATCH, CHECK_DELETE_BATCH, 10]);

    expect((await runRetention(store, now)).checks).toBe(2 * CHECK_DELETE_BATCH + 10);
    expect(store.deleteChecksBefore).toHaveBeenCalledTimes(3);
  });

  it("stops after a fixed number of batches and leaves the rest for the next run", async () => {
    const store = repo(Array.from({ length: MAX_CHECK_BATCHES + 5 }, () => CHECK_DELETE_BATCH));

    expect((await runRetention(store, now)).checks).toBe(MAX_CHECK_BATCHES * CHECK_DELETE_BATCH);
    expect(store.deleteChecksBefore).toHaveBeenCalledTimes(MAX_CHECK_BATCHES);
  });
});
