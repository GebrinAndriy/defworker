import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, checks, clients, incidents, sites, speedResults } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createReportRepository } from "./report-repository";

const week = { start: new Date("2026-12-07T00:00:00Z"), end: new Date("2026-12-14T00:00:00Z") };
const at = (value: string) => new Date(`2026-12-${value}Z`);

describe("report repository", () => {
  let db: Database;
  let close: () => Promise<void>;
  let agencyId: string;
  let clientId: string;
  let siteId: string;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
    const [agency] = await db.insert(agencies).values({ name: "Northlane", slug: "northlane" }).returning({ id: agencies.id });
    agencyId = agency!.id;
    const [client] = await db.insert(clients).values({ agencyId, name: "Harbour & Co" }).returning({ id: clients.id });
    clientId = client!.id;
    const [site] = await db
      .insert(sites)
      .values({ agencyId, clientId, name: "Main shop", url: "https://shop.example/", checkIntervalSeconds: 300, createdAt: at("01T00:00:00"), certExpiresAt: new Date("2027-03-14T00:00:00Z") })
      .returning({ id: sites.id });
    siteId = site!.id;
  });

  afterEach(async () => {
    await close();
  });

  it("reads the client's sites, the outages that touch the week, the mean response time and the last speed score before the week ended", async () => {
    await db.insert(incidents).values([
      { siteId, startedAt: at("09T03:12:00"), resolvedAt: at("09T03:24:00"), cause: "http_status" },
      { siteId, startedAt: at("06T23:30:00"), resolvedAt: at("07T00:30:00"), cause: "timeout" },
      { siteId, startedAt: at("02T10:00:00"), resolvedAt: at("02T11:00:00"), cause: "timeout" },
      { siteId, startedAt: at("15T10:00:00"), resolvedAt: null, cause: "timeout" },
    ]);
    const check = (day: string, responseMs: number, outcome: "up" | "down" = "up") => ({ siteId, checkedAt: at(day), outcome, responseMs, ...(outcome === "down" ? { failure: "timeout" as const } : {}) });
    await db.insert(checks).values([check("08T10:00:00", 100), check("10T10:00:00", 200), check("10T11:00:00", 10_000, "down"), check("03T10:00:00", 900)]);
    await db.insert(speedResults).values([
      { siteId, measuredAt: at("04T05:00:00"), score: 74, lcpMs: 3900 },
      { siteId, measuredAt: at("11T05:00:00"), score: null, lcpMs: null },
      { siteId, measuredAt: at("15T05:00:00"), score: 95, lcpMs: 1200 },
    ]);

    const report = await createReportRepository(db).find(agencyId, clientId, week);

    expect(report).toMatchObject({ agencyName: "Northlane", clientName: "Harbour & Co", sites: [{ id: siteId, name: "Main shop", avgResponseMs: 150, speedScore: 74, certExpiresAt: new Date("2027-03-14T00:00:00Z") }] });
    expect(report!.outages.map((outage) => outage.startedAt)).toEqual([at("09T03:12:00"), at("06T23:30:00")]);
  });

  it("finds nothing for a client of another agency", async () => {
    const [other] = await db.insert(agencies).values({ name: "Other", slug: "other" }).returning({ id: agencies.id });

    expect(await createReportRepository(db).find(other!.id, clientId, week)).toBeNull();
  });
});
