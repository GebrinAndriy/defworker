import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, checks, clients, sites } from "../schema";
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

    expect(await createCheckRepository(db).claimDue(now, 10)).toEqual([{ id: due, url: "https://due.example/" }]);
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

  it("records up and down results", async () => {
    const siteId = await addSite("https://due.example/", now);

    await createCheckRepository(db).record([
      { siteId, checkedAt: now, outcome: "up", statusCode: 200, responseMs: 180 },
      { siteId, checkedAt: minutesFromNow(5), outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 },
    ]);

    expect(await db.select({ outcome: checks.outcome, failure: checks.failure, statusCode: checks.statusCode, responseMs: checks.responseMs }).from(checks)).toEqual([
      { outcome: "up", failure: null, statusCode: 200, responseMs: 180 },
      { outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 },
    ]);
  });

  it("has the database refuse a down result without a reason", async () => {
    const siteId = await addSite("https://due.example/", now);

    await expect(db.insert(checks).values({ siteId, checkedAt: now, outcome: "down", failure: null, responseMs: 1 })).rejects.toThrow();
    await expect(db.insert(checks).values({ siteId, checkedAt: now, outcome: "up", failure: "timeout", responseMs: 1 })).rejects.toThrow();
  });
});
