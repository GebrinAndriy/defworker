import type { StatusChange } from "@defworker/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, agencyMembers, checks, clients, incidents, notifications, sites, telegramChats, users } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createCheckRepository } from "./check-repository";

const now = new Date("2026-12-17T12:00:00Z");
const minutesFromNow = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

describe("check repository", () => {
  let db: Database;
  let close: () => Promise<void>;
  let agencyId: string;
  let clientId: string;

  async function addSite(url: string, nextCheckAt: Date, checkIntervalSeconds = 300) {
    const [site] = await db.insert(sites).values({ agencyId, clientId, name: url, url, checkIntervalSeconds, nextCheckAt }).returning({ id: sites.id });
    return site!.id;
  }

  async function nextCheckOf(siteId: string) {
    const rows = await db.select({ id: sites.id, nextCheckAt: sites.nextCheckAt }).from(sites);
    return rows.find((row) => row.id === siteId)?.nextCheckAt;
  }

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
    const [agency] = await db.insert(agencies).values({ name: "Northlane", slug: "northlane" }).returning({ id: agencies.id });
    agencyId = agency!.id;
    const [client] = await db.insert(clients).values({ agencyId, name: "Harbour & Co" }).returning({ id: clients.id });
    clientId = client!.id;
  });

  afterEach(async () => {
    await close();
  });

  it("claims only the sites that are due and schedules their next check", async () => {
    const due = await addSite("https://due.example/", minutesFromNow(-1), 60);
    await addSite("https://later.example/", minutesFromNow(3));

    expect(await createCheckRepository(db).claimDue(now, 10)).toEqual([{ id: due, url: "https://due.example/", state: { status: "up" } }]);
    expect(await nextCheckOf(due)).toEqual(minutesFromNow(1));
  });

  it("does not hand the same site out twice", async () => {
    const repo = createCheckRepository(db);
    await addSite("https://due.example/", now);

    expect(await repo.claimDue(now, 10)).toHaveLength(1);
    expect(await repo.claimDue(now, 10)).toEqual([]);
  });

  it("claims the longest-waiting sites first, up to the limit", async () => {
    await addSite("https://recent.example/", minutesFromNow(-1));
    await addSite("https://oldest.example/", minutesFromNow(-30));
    await addSite("https://older.example/", minutesFromNow(-10));

    const claimed = await createCheckRepository(db).claimDue(now, 2);

    expect(claimed.map((site) => site.url).sort()).toEqual(["https://older.example/", "https://oldest.example/"]);
  });

  it("hands out each site with its current state", async () => {
    const siteId = await addSite("https://due.example/", now);
    await db.update(sites).set({ status: "suspected", failingSince: minutesFromNow(-1), failureCause: "timeout" });

    expect(await createCheckRepository(db).claimDue(now, 10)).toEqual([
      { id: siteId, url: "https://due.example/", state: { status: "suspected", failingSince: minutesFromNow(-1), cause: "timeout" } },
    ]);
  });

  it("saves the check, the new status and an opened incident together", async () => {
    const siteId = await addSite("https://due.example/", now);
    const repo = createCheckRepository(db);

    await repo.saveBatch([
      {
        check: { siteId, checkedAt: now, outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 },
        change: { state: { status: "down", failingSince: minutesFromNow(-1), cause: "timeout" }, event: { type: "opened", startedAt: minutesFromNow(-1), cause: "timeout" }, recheckSoon: false },
      },
    ]);

    expect(await db.select({ outcome: checks.outcome, failure: checks.failure, responseMs: checks.responseMs }).from(checks)).toEqual([{ outcome: "down", failure: "timeout", responseMs: 10_000 }]);
    expect(await db.select({ status: sites.status, failingSince: sites.failingSince, failureCause: sites.failureCause }).from(sites)).toEqual([
      { status: "down", failingSince: minutesFromNow(-1), failureCause: "timeout" },
    ]);
    expect(await db.select({ startedAt: incidents.startedAt, resolvedAt: incidents.resolvedAt, cause: incidents.cause }).from(incidents)).toEqual([
      { startedAt: minutesFromNow(-1), resolvedAt: null, cause: "timeout" },
    ]);
  });

  it("checks a suspected site again after a minute", async () => {
    const siteId = await addSite("https://due.example/", now);

    await createCheckRepository(db).saveBatch([
      {
        check: { siteId, checkedAt: now, outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 },
        change: { state: { status: "suspected", failingSince: now, cause: "timeout" }, event: null, recheckSoon: true },
      },
    ]);

    expect(await nextCheckOf(siteId)).toEqual(minutesFromNow(1));
  });

  it("resolves the open incident and clears the failure fields", async () => {
    const siteId = await addSite("https://due.example/", now);
    await db.update(sites).set({ status: "recovering", failingSince: minutesFromNow(-10), recoveringSince: minutesFromNow(-1), failureCause: "timeout" });
    await db.insert(incidents).values({ siteId, startedAt: minutesFromNow(-10), cause: "timeout" });

    await createCheckRepository(db).saveBatch([
      {
        check: { siteId, checkedAt: now, outcome: "up", statusCode: 200, responseMs: 150 },
        change: { state: { status: "up" }, event: { type: "resolved", resolvedAt: minutesFromNow(-1) }, recheckSoon: false },
      },
    ]);

    expect(await db.select({ resolvedAt: incidents.resolvedAt }).from(incidents)).toEqual([{ resolvedAt: minutesFromNow(-1) }]);
    expect(await db.select({ status: sites.status, failingSince: sites.failingSince, recoveringSince: sites.recoveringSince }).from(sites)).toEqual([
      { status: "up", failingSince: null, recoveringSince: null },
    ]);
  });

  it("keeps nothing when one part of the batch fails", async () => {
    const siteId = await addSite("https://due.example/", now);
    const broken = { state: { status: "down", failingSince: null, cause: "timeout" }, event: null, recheckSoon: false } as unknown as StatusChange;

    await expect(
      createCheckRepository(db).saveBatch([{ check: { siteId, checkedAt: now, outcome: "down", failure: "timeout", statusCode: null, responseMs: 1 }, change: broken }]),
    ).rejects.toThrow();
    expect(await db.select().from(checks)).toEqual([]);
  });

  it("has the database allow only one open incident per site", async () => {
    const siteId = await addSite("https://due.example/", now);
    await db.insert(incidents).values({ siteId, startedAt: now, cause: "timeout" });

    await expect(db.insert(incidents).values({ siteId, startedAt: minutesFromNow(1), cause: "connection" })).rejects.toThrow();
    await db.update(incidents).set({ resolvedAt: minutesFromNow(2) });
    await db.insert(incidents).values({ siteId, startedAt: minutesFromNow(3), cause: "connection" });
  });

  it("has the database refuse a status without its fields", async () => {
    await addSite("https://due.example/", now);

    await expect(db.update(sites).set({ status: "down" })).rejects.toThrow();
    await expect(db.update(sites).set({ status: "down", failureCause: "timeout" })).rejects.toThrow();
    await expect(db.update(sites).set({ status: "down", failingSince: now })).rejects.toThrow();
    await expect(db.update(sites).set({ status: "up", failingSince: now, failureCause: "timeout" })).rejects.toThrow();
  });

  it("has the database refuse a down result without a reason", async () => {
    const siteId = await addSite("https://due.example/", now);

    await expect(db.insert(checks).values({ siteId, checkedAt: now, outcome: "down", failure: null, responseMs: 1 })).rejects.toThrow();
    await expect(db.insert(checks).values({ siteId, checkedAt: now, outcome: "up", failure: "timeout", responseMs: 1 })).rejects.toThrow();
  });

  it("queues an email for every agency member and a message for every connected chat", async () => {
    const siteId = await addSite("https://due.example/", now);
    const members = await db.insert(users).values([{ email: "owner@northlane.studio", passwordHash: "h" }, { email: "dev@northlane.studio", passwordHash: "h" }]).returning({ id: users.id });
    await db.insert(agencyMembers).values(members.map(({ id }, index) => ({ agencyId, userId: id, role: index === 0 ? ("owner" as const) : ("member" as const) })));
    await db.insert(telegramChats).values({ agencyId, chatId: -1002233445566, title: "Northlane alerts" });
    const repo = createCheckRepository(db);

    await repo.saveBatch([
      {
        check: { siteId, checkedAt: now, outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 },
        change: { state: { status: "down", failingSince: now, cause: "timeout" }, event: { type: "opened", startedAt: now, cause: "timeout" }, recheckSoon: false },
      },
    ]);
    await repo.saveBatch([
      {
        check: { siteId, checkedAt: minutesFromNow(2), outcome: "up", statusCode: 200, responseMs: 100 },
        change: { state: { status: "up" }, event: { type: "resolved", resolvedAt: minutesFromNow(1) }, recheckSoon: false },
      },
    ]);

    const queued = await db.select({ kind: notifications.kind, channel: notifications.channel, recipient: notifications.recipient }).from(notifications);
    expect(queued.map((row) => `${row.kind} ${row.channel} ${row.recipient}`).sort()).toEqual([
      "incident_opened email dev@northlane.studio",
      "incident_opened email owner@northlane.studio",
      "incident_opened telegram -1002233445566",
      "incident_resolved email dev@northlane.studio",
      "incident_resolved email owner@northlane.studio",
      "incident_resolved telegram -1002233445566",
    ]);
  });

  it("queues nothing for the demo agency", async () => {
    await db.update(agencies).set({ isDemo: true });
    const siteId = await addSite("https://due.example/", now);
    const [member] = await db.insert(users).values({ email: "demo@example.com", passwordHash: "!" }).returning({ id: users.id });
    await db.insert(agencyMembers).values({ agencyId, userId: member!.id, role: "owner" });

    await createCheckRepository(db).saveBatch([
      {
        check: { siteId, checkedAt: now, outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 },
        change: { state: { status: "down", failingSince: now, cause: "timeout" }, event: { type: "opened", startedAt: now, cause: "timeout" }, recheckSoon: false },
      },
    ]);

    expect(await db.select().from(incidents)).toHaveLength(1);
    expect(await db.select().from(notifications)).toEqual([]);
  });
});
