import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, clients, incidents, notifications, sites } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createNotificationRepository, MAX_ATTEMPTS } from "./notification-repository";

const now = new Date("2026-12-17T12:00:00Z");
const minutesFromNow = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

describe("notification repository", () => {
  let db: Database;
  let close: () => Promise<void>;
  let incidentId: string;

  async function queue(recipient: string, overrides: Partial<typeof notifications.$inferInsert> = {}) {
    const [row] = await db.insert(notifications).values({ incidentId, kind: "incident_opened", recipient, nextAttemptAt: now, ...overrides }).returning({ id: notifications.id });
    return row!.id;
  }

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
    const [agency] = await db.insert(agencies).values({ name: "Northlane", slug: "northlane" }).returning({ id: agencies.id });
    const [client] = await db.insert(clients).values({ agencyId: agency!.id, name: "Harbour & Co" }).returning({ id: clients.id });
    const [site] = await db
      .insert(sites)
      .values({ agencyId: agency!.id, clientId: client!.id, name: "Main shop", url: "https://shop.northlane.studio/", checkIntervalSeconds: 300 })
      .returning({ id: sites.id });
    const [incident] = await db.insert(incidents).values({ siteId: site!.id, startedAt: minutesFromNow(-5), cause: "timeout" }).returning({ id: incidents.id });
    incidentId = incident!.id;
  });

  afterEach(async () => {
    await close();
  });

  it("claims a pending email with what the message needs", async () => {
    const id = await queue("owner@northlane.studio");

    expect(await createNotificationRepository(db).claimPending(now, 10)).toEqual([
      { id, kind: "incident_opened", recipient: "owner@northlane.studio", siteName: "Main shop", siteUrl: "https://shop.northlane.studio/", startedAt: minutesFromNow(-5), cause: "timeout" },
    ]);
  });

  it("does not hand the same email out twice while it is leased", async () => {
    const repo = createNotificationRepository(db);
    await queue("owner@northlane.studio");

    expect(await repo.claimPending(now, 10)).toHaveLength(1);
    expect(await repo.claimPending(minutesFromNow(5), 10)).toEqual([]);
    expect(await repo.claimPending(minutesFromNow(11), 10)).toHaveLength(1);
  });

  it("stops after a sent email", async () => {
    const repo = createNotificationRepository(db);
    const id = await queue("owner@northlane.studio");
    await repo.claimPending(now, 10);

    await repo.markSent(id, now);

    expect(await repo.claimPending(minutesFromNow(60), 10)).toEqual([]);
  });

  it("keeps the error of a failed send and retries it later", async () => {
    const repo = createNotificationRepository(db);
    const id = await queue("owner@northlane.studio");
    await repo.claimPending(now, 10);

    await repo.markFailed(id, "Resend refused the email with status 500");

    expect(await db.select({ attempts: notifications.attempts, lastError: notifications.lastError }).from(notifications)).toEqual([
      { attempts: 1, lastError: "Resend refused the email with status 500" },
    ]);
    expect(await repo.claimPending(minutesFromNow(11), 10)).toHaveLength(1);
  });

  it("gives up after the last attempt", async () => {
    await queue("owner@northlane.studio", { attempts: MAX_ATTEMPTS });

    expect(await createNotificationRepository(db).claimPending(now, 10)).toEqual([]);
  });

  it("reads the end of a resolved incident", async () => {
    await db.update(incidents).set({ resolvedAt: now });
    await queue("owner@northlane.studio", { kind: "incident_resolved" });

    expect(await createNotificationRepository(db).claimPending(now, 10)).toMatchObject([{ kind: "incident_resolved", resolvedAt: now }]);
  });
});
