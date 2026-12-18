import { RECENT_CHECKS } from "@defworker/core";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, checks, clients, incidents, sites, users } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createMonitoringRepository } from "./monitoring-repository";

const now = new Date("2026-12-17T12:00:00Z");
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

describe("monitoring repository", () => {
  let db: Database;
  let close: () => Promise<void>;

  async function addAgency(slug: string) {
    const [agency] = await db.insert(agencies).values({ name: slug, slug }).returning({ id: agencies.id });
    const [client] = await db.insert(clients).values({ agencyId: agency!.id, name: "Harbour & Co" }).returning({ id: clients.id });
    return { agencyId: agency!.id, clientId: client!.id };
  }

  async function addSite(owner: { agencyId: string; clientId: string }, name: string) {
    const [site] = await db
      .insert(sites)
      .values({ ...owner, name, url: `https://${name}.example/`, checkIntervalSeconds: 300, createdAt: minutesAgo(600) })
      .returning({ id: sites.id });
    return site!.id;
  }

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });

  afterEach(async () => {
    await close();
  });

  it("gives each site its status and only its latest check", async () => {
    const owner = await addAgency("northlane");
    const checked = await addSite(owner, "shop");
    const fresh = await addSite(owner, "blog");
    await db.update(sites).set({ status: "suspected", failingSince: minutesAgo(1), failureCause: "timeout" }).where(eq(sites.id, checked));
    await db.insert(checks).values([
      { siteId: checked, checkedAt: minutesAgo(6), outcome: "up", statusCode: 200, responseMs: 210 },
      { siteId: checked, checkedAt: minutesAgo(1), outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 },
    ]);

    const health = await createMonitoringRepository(db).healthByAgency(owner.agencyId);

    expect(health.find((site) => site.siteId === checked)).toEqual({
      siteId: checked,
      status: "suspected",
      monitoredSince: minutesAgo(600),
      certExpiresAt: null,
      lastCheck: { checkedAt: minutesAgo(1), outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 },
      recentChecks: [
        { checkedAt: minutesAgo(6), outcome: "up", failure: null, statusCode: 200, responseMs: 210 },
        { checkedAt: minutesAgo(1), outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 },
      ],
    });
    expect(health.find((site) => site.siteId === fresh)).toMatchObject({ status: "up", lastCheck: null, recentChecks: [] });
  });

  it("keeps only the newest checks of each site, oldest first", async () => {
    const owner = await addAgency("northlane");
    const siteId = await addSite(owner, "shop");
    await db.insert(checks).values(
      Array.from({ length: RECENT_CHECKS + 5 }, (_, i) => ({ siteId, checkedAt: minutesAgo(i * 5), outcome: "up" as const, statusCode: 200, responseMs: i })),
    );

    const [site] = await createMonitoringRepository(db).healthByAgency(owner.agencyId);

    expect(site!.recentChecks).toHaveLength(RECENT_CHECKS);
    expect(site!.recentChecks.at(0)!.checkedAt).toEqual(minutesAgo((RECENT_CHECKS - 1) * 5));
    expect(site!.lastCheck!.checkedAt).toEqual(now);
  });

  it("lists open incidents and those resolved since a time, newest first", async () => {
    const owner = await addAgency("northlane");
    const siteId = await addSite(owner, "shop");
    await db.insert(incidents).values([
      { siteId, startedAt: minutesAgo(500), resolvedAt: minutesAgo(490), cause: "timeout" },
      { siteId, startedAt: minutesAgo(100), resolvedAt: minutesAgo(90), cause: "http_status" },
      { siteId, startedAt: minutesAgo(10), cause: "connection" },
    ]);

    const listed = await createMonitoringRepository(db).incidentsSince(owner.agencyId, minutesAgo(200));

    expect(listed.map((incident) => incident.cause)).toEqual(["connection", "http_status"]);
    expect(listed[0]).toMatchObject({ siteId, siteName: "shop", resolvedAt: null });
  });

  it("shows nothing from another agency", async () => {
    const other = await addAgency("other");
    const siteId = await addSite(other, "theirs");
    await db.insert(incidents).values({ siteId, startedAt: minutesAgo(5), cause: "timeout" });
    await db.insert(checks).values({ siteId, checkedAt: minutesAgo(5), outcome: "up", statusCode: 200, responseMs: 100 });
    const mine = await addAgency("northlane");

    const repo = createMonitoringRepository(db);

    expect(await repo.healthByAgency(mine.agencyId)).toEqual([]);
    expect(await repo.incidentsSince(mine.agencyId, minutesAgo(60))).toEqual([]);
  });

  it("records who acknowledged an open incident, once and only within the agency", async () => {
    const owner = await addAgency("northlane");
    const other = await addAgency("other");
    const siteId = await addSite(owner, "shop");
    const [user] = await db.insert(users).values({ email: "anna@northlane.studio", passwordHash: "hash" }).returning({ id: users.id });
    const [open, resolved] = await db
      .insert(incidents)
      .values([
        { siteId, startedAt: minutesAgo(10), cause: "timeout" },
        { siteId, startedAt: minutesAgo(100), resolvedAt: minutesAgo(90), cause: "timeout" },
      ])
      .returning({ id: incidents.id });
    const repo = createMonitoringRepository(db);

    expect(await repo.acknowledge(other.agencyId, open!.id, user!.id, minutesAgo(5))).toBe(false);
    expect(await repo.acknowledge(owner.agencyId, resolved!.id, user!.id, minutesAgo(5))).toBe(false);
    expect(await repo.acknowledge(owner.agencyId, open!.id, user!.id, minutesAgo(5))).toBe(true);
    expect(await repo.acknowledge(owner.agencyId, open!.id, user!.id, minutesAgo(1))).toBe(false);

    const [listed] = await repo.incidentsSince(owner.agencyId, minutesAgo(60));
    expect(listed).toMatchObject({ acknowledgedAt: minutesAgo(5), acknowledgedBy: "anna@northlane.studio" });
  });
});
