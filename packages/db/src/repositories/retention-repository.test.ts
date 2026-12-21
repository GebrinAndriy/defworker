import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, checks, clients, incidents, notifications, passwordResets, pendingSignUps, reportEmailConfirmations, sessions, sites, speedResults, telegramLinkTokens, users } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createRetentionRepository } from "./retention-repository";

const now = new Date("2026-12-18T03:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60_000);

describe("retention repository", () => {
  let db: Database;
  let close: () => Promise<void>;
  let siteId: string;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
    const [agency] = await db.insert(agencies).values({ name: "Northlane", slug: "northlane" }).returning({ id: agencies.id });
    const [client] = await db.insert(clients).values({ agencyId: agency!.id, name: "Harbour & Co" }).returning({ id: clients.id });
    const [site] = await db.insert(sites).values({ agencyId: agency!.id, clientId: client!.id, name: "Main", url: "https://harbour.example/", checkIntervalSeconds: 300 }).returning({ id: sites.id });
    siteId = site!.id;
    const [user] = await db.insert(users).values({ email: "owner@northlane.studio", passwordHash: "h" }).returning({ id: users.id });
    await db.insert(sessions).values([
      { tokenHash: "old", userId: user!.id, expiresAt: daysAgo(1) },
      { tokenHash: "live", userId: user!.id, expiresAt: daysAgo(-5) },
    ]);
    await db.insert(pendingSignUps).values([
      { tokenHash: "old", email: "a@example.com", passwordHash: "h", agencyName: "A", expiresAt: daysAgo(1) },
      { tokenHash: "live", email: "b@example.com", passwordHash: "h", agencyName: "B", expiresAt: daysAgo(-1) },
    ]);
    await db.insert(passwordResets).values([
      { tokenHash: "old", userId: user!.id, expiresAt: daysAgo(1) },
      { tokenHash: "live", userId: user!.id, expiresAt: daysAgo(-1) },
    ]);
    await db.insert(reportEmailConfirmations).values([
      { tokenHash: "old", clientId: client!.id, email: "a@example.com", expiresAt: daysAgo(1) },
    ]);
    await db.insert(telegramLinkTokens).values([
      { tokenHash: "old", agencyId: agency!.id, expiresAt: daysAgo(1) },
      { tokenHash: "live", agencyId: agency!.id, expiresAt: daysAgo(-1) },
    ]);
  });

  afterEach(async () => {
    await close();
  });

  it("deletes only expired sessions, sign-up, password reset, report email and Telegram links", async () => {
    const repo = createRetentionRepository(db);

    expect(await repo.deleteExpiredSessions(now)).toBe(1);
    expect(await repo.deleteExpiredSignUps(now)).toBe(1);
    expect(await repo.deleteExpiredPasswordResets(now)).toBe(1);
    expect(await repo.deleteExpiredReportEmailLinks(now)).toBe(1);
    expect(await repo.deleteExpiredTelegramLinks(now)).toBe(1);
    expect((await db.select().from(sessions)).map((row) => row.tokenHash)).toEqual(["live"]);
    expect((await db.select().from(pendingSignUps)).map((row) => row.tokenHash)).toEqual(["live"]);
    expect((await db.select().from(passwordResets)).map((row) => row.tokenHash)).toEqual(["live"]);
    expect((await db.select().from(telegramLinkTokens)).map((row) => row.tokenHash)).toEqual(["live"]);
  });

  it("deletes old checks in batches and keeps recent ones", async () => {
    const check = (days: number) => ({ siteId, checkedAt: daysAgo(days), outcome: "up" as const, responseMs: 90 });
    await db.insert(checks).values([check(40), check(35), check(31), check(2)]);
    const repo = createRetentionRepository(db);

    expect(await repo.deleteChecksBefore(daysAgo(30), 2)).toBe(2);
    expect(await repo.deleteChecksBefore(daysAgo(30), 2)).toBe(1);
    expect(await db.select().from(checks)).toHaveLength(1);
  });

  it("deletes old resolved incidents with their notifications, never an open one", async () => {
    const [old, open, recent] = await db
      .insert(incidents)
      .values([
        { siteId, startedAt: daysAgo(500), resolvedAt: daysAgo(499), cause: "timeout" },
        { siteId, startedAt: daysAgo(450), cause: "timeout" },
        { siteId, startedAt: daysAgo(10), resolvedAt: daysAgo(9), cause: "timeout" },
      ])
      .returning({ id: incidents.id });
    await db.insert(notifications).values([
      { incidentId: old!.id, kind: "incident_opened", recipient: "owner@northlane.studio", createdAt: daysAgo(500) },
      { incidentId: recent!.id, kind: "incident_opened", recipient: "owner@northlane.studio", createdAt: daysAgo(10) },
    ]);
    const repo = createRetentionRepository(db);

    expect(await repo.deleteIncidentsResolvedBefore(daysAgo(400))).toBe(1);
    expect((await db.select().from(incidents)).map((row) => row.id).sort()).toEqual([open!.id, recent!.id].sort());
    expect(await repo.deleteNotificationsCreatedBefore(daysAgo(30))).toBe(0);
    expect(await repo.deleteNotificationsCreatedBefore(daysAgo(5))).toBe(1);
  });
  it("deletes speed runs older than the cut-off", async () => {
    const [agency] = await db.insert(agencies).values({ name: "Speedy", slug: "speedy" }).returning({ id: agencies.id });
    const [client] = await db.insert(clients).values({ agencyId: agency!.id, name: "Client" }).returning({ id: clients.id });
    const [site] = await db.insert(sites).values({ agencyId: agency!.id, clientId: client!.id, name: "Shop", url: "https://shop.example/", checkIntervalSeconds: 300 }).returning({ id: sites.id });
    await db.insert(speedResults).values([
      { siteId: site!.id, measuredAt: daysAgo(200), score: 70, lcpMs: 3000 },
      { siteId: site!.id, measuredAt: daysAgo(7), score: 90, lcpMs: 1500 },
    ]);

    expect(await createRetentionRepository(db).deleteSpeedResultsBefore(daysAgo(180))).toBe(1);
    expect((await db.select().from(speedResults)).map((row) => row.score)).toEqual([90]);
  });
});
