import { normalizeSiteUrl, uptimeBasisPoints } from "@defworker/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, incidents, sites } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createAccountRepository } from "../repositories/account-repository";
import { createStatusPageRepository } from "../repositories/status-page-repository";
import { DEMO_CLIENTS, demoSitesCreatedAt } from "./demo-data";
import { seedDemo } from "./seed-demo";

const now = new Date("2026-12-18T12:00:00Z");

describe("seedDemo", () => {
  let db: Database;
  let close: () => Promise<void>;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });

  afterEach(async () => {
    await close();
  });

  it("creates a demo agency that Try the demo can sign into", async () => {
    expect(await seedDemo(db, now)).toBe("created");

    const userId = await createAccountRepository(db).findDemoUserId();
    expect(userId).not.toBeNull();
    expect((await createAccountRepository(db).findByUserId(userId!))?.agency).toMatchObject({ name: "Brightline Studio", isDemo: true });
    expect(await db.select({ url: sites.url }).from(sites)).toHaveLength(3);
    expect(await createStatusPageRepository(db).find("demo", "harbour-and-co", now)).toMatchObject({ clientName: "Harbour & Co" });
  });

  it("changes nothing the second time", async () => {
    await seedDemo(db, now);

    expect(await seedDemo(db, now)).toBe("exists");
    expect(await db.select().from(agencies)).toHaveLength(1);
    expect(await db.select().from(incidents)).toHaveLength(5);
  });

  it("uses addresses the app itself would accept", () => {
    for (const site of DEMO_CLIENTS.flatMap((client) => client.sites)) {
      expect(normalizeSiteUrl(site.url)).toMatchObject({ ok: true, url: site.url });
    }
  });

  it("gives each site a believable month of history", async () => {
    await seedDemo(db, now);
    const rows = await db.select({ siteId: incidents.siteId, startedAt: incidents.startedAt, resolvedAt: incidents.resolvedAt }).from(incidents);

    for (const { id } of await db.select({ id: sites.id }).from(sites)) {
      const uptime = uptimeBasisPoints(rows.filter((row) => row.siteId === id), demoSitesCreatedAt(now), now);
      expect(uptime).toBeGreaterThan(9900);
      expect(uptime).toBeLessThan(10_000);
    }
  });
});
