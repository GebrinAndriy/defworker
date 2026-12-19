import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, clients, sites } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createSpeedRepository } from "./speed-repository";

const now = new Date("2026-12-18T05:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60_000);

describe("speed repository", () => {
  let db: Database;
  let close: () => Promise<void>;
  let agencyId: string;
  let siteIds: Record<string, string>;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
    const [agency] = await db.insert(agencies).values({ name: "Northlane", slug: "northlane" }).returning({ id: agencies.id });
    const [other] = await db.insert(agencies).values({ name: "Other", slug: "other" }).returning({ id: agencies.id });
    agencyId = agency!.id;
    const [client] = await db.insert(clients).values({ agencyId, name: "Harbour & Co" }).returning({ id: clients.id });
    const [otherClient] = await db.insert(clients).values({ agencyId: other!.id, name: "Elsewhere" }).returning({ id: clients.id });
    const site = (name: string, createdAt: Date) => ({ agencyId, clientId: client!.id, name, url: `https://${name}.example/`, checkIntervalSeconds: 300, createdAt });
    const rows = await db
      .insert(sites)
      .values([site("weekly", daysAgo(60)), site("recent", daysAgo(50)), site("new", daysAgo(1)), { ...site("foreign", daysAgo(40)), agencyId: other!.id, clientId: otherClient!.id }])
      .returning({ id: sites.id, name: sites.name });
    siteIds = Object.fromEntries(rows.map((row) => [row.name, row.id]));
  });

  afterEach(async () => {
    await close();
  });

  it("lists sites never measured first, then those measured before the cut-off", async () => {
    const repo = createSpeedRepository(db);
    await repo.save(siteIds.weekly!, daysAgo(8), { score: 80, lcpMs: 2500 });
    await repo.save(siteIds.recent!, daysAgo(2), null);

    const due = await repo.dueForCheck(daysAgo(7), 10);

    expect(due.map((target) => target.url)).toEqual(["https://foreign.example/", "https://new.example/", "https://weekly.example/"]);
    expect(await repo.dueForCheck(daysAgo(7), 1)).toHaveLength(1);
  });

  it("returns the agency's runs since a date, oldest first, failed runs included", async () => {
    const repo = createSpeedRepository(db);
    await repo.save(siteIds.weekly!, daysAgo(100), { score: 50, lcpMs: 5000 });
    await repo.save(siteIds.weekly!, daysAgo(14), { score: 74, lcpMs: 3900 });
    await repo.save(siteIds.weekly!, daysAgo(7), null);
    await repo.save(siteIds.foreign!, daysAgo(7), { score: 99, lcpMs: 900 });

    const history = await repo.historyByAgency(agencyId, daysAgo(84));

    expect([...history.keys()]).toEqual([siteIds.weekly]);
    expect(history.get(siteIds.weekly!)).toEqual([
      { measuredAt: daysAgo(14), score: 74, lcpMs: 3900 },
      { measuredAt: daysAgo(7), score: null, lcpMs: null },
    ]);
  });
});
