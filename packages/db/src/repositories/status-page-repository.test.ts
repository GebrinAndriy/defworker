import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, clients, incidents, sites } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createStatusPageRepository } from "./status-page-repository";

const now = new Date("2026-12-18T12:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60_000);

describe("status page repository", () => {
  let db: Database;
  let close: () => Promise<void>;

  async function addClient(agencySlug: string, statusSlug: string | null) {
    const [agency] = await db.insert(agencies).values({ name: agencySlug, slug: agencySlug }).onConflictDoNothing().returning({ id: agencies.id });
    const agencyId = agency?.id ?? (await db.select({ id: agencies.id }).from(agencies))[0]!.id;
    const [client] = await db.insert(clients).values({ agencyId, name: "Harbour & Co", statusSlug }).returning({ id: clients.id });
    return { agencyId, clientId: client!.id };
  }

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });

  afterEach(async () => {
    await close();
  });

  it("finds a published page with its sites and recent outages", async () => {
    const owner = await addClient("northlane", "harbour");
    const [site] = await db.insert(sites).values({ ...owner, name: "Shop", url: "https://shop.example/", checkIntervalSeconds: 300 }).returning({ id: sites.id });
    await db.insert(incidents).values([
      { siteId: site!.id, startedAt: daysAgo(200), resolvedAt: daysAgo(199), cause: "timeout" },
      { siteId: site!.id, startedAt: daysAgo(3), resolvedAt: daysAgo(3), cause: "http_status" },
    ]);

    const page = await createStatusPageRepository(db).find("northlane", "harbour", daysAgo(90));

    expect(page).toMatchObject({ clientName: "Harbour & Co", sites: [{ id: site!.id, name: "Shop", status: "up" }] });
    expect(page?.incidents.map((incident) => incident.cause)).toEqual(["http_status"]);
  });

  it("finds nothing for a page that is off or a slug under another agency", async () => {
    await addClient("northlane", null);
    await addClient("other", "harbour");

    const repo = createStatusPageRepository(db);

    expect(await repo.find("northlane", "harbour", daysAgo(90))).toBeNull();
    expect(await repo.find("missing", "harbour", daysAgo(90))).toBeNull();
  });
});
