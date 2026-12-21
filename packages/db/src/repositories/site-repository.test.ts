import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, clients, sites } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createClientRepository } from "./client-repository";
import { createSiteRepository } from "./site-repository";

describe("site repository", () => {
  let db: Database;
  let close: () => Promise<void>;
  let agencyId: string;
  let clientId: string;

  async function createAgency(slug: string) {
    const [agency] = await db.insert(agencies).values({ name: slug, slug }).returning({ id: agencies.id });
    return agency!.id;
  }

  function newSite(url: string, overrides: Partial<{ agencyId: string; clientId: string }> = {}) {
    return { agencyId, clientId, name: url, url, checkIntervalSeconds: 300, ...overrides };
  }

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
    agencyId = await createAgency("northlane");
    clientId = (await createClientRepository(db).create({ agencyId, name: "Harbour & Co" })).id;
  });

  afterEach(async () => {
    await close();
  });

  it("adds sites up to the limit and then refuses", async () => {
    const repo = createSiteRepository(db);

    expect(await repo.createWithinLimit(newSite("https://a.example/"), 2)).toMatchObject({ ok: true, site: { url: "https://a.example/", clientId } });
    expect(await repo.createWithinLimit(newSite("https://b.example/"), 2)).toMatchObject({ ok: true });
    expect(await repo.createWithinLimit(newSite("https://c.example/"), 2)).toEqual({ ok: false, reason: "limit_reached" });
  });

  it("does not let parallel adds pass the limit", async () => {
    const repo = createSiteRepository(db);

    const results = await Promise.all(["a", "b", "c", "d"].map((name) => repo.createWithinLimit(newSite(`https://${name}.example/`), 2)));

    expect(results.filter((result) => result.ok)).toHaveLength(2);
    expect(await repo.listByAgency(agencyId)).toHaveLength(2);
  });

  it("counts the limit per agency", async () => {
    const repo = createSiteRepository(db);
    const otherAgency = await createAgency("other");
    const otherClient = (await createClientRepository(db).create({ agencyId: otherAgency, name: "Client" })).id;
    await repo.createWithinLimit(newSite("https://a.example/"), 1);

    expect(await repo.createWithinLimit(newSite("https://a.example/", { agencyId: otherAgency, clientId: otherClient }), 1)).toMatchObject({ ok: true });
  });

  it("refuses the same URL twice in one agency", async () => {
    const repo = createSiteRepository(db);
    await repo.createWithinLimit(newSite("https://a.example/"), 3);

    expect(await repo.createWithinLimit(newSite("https://a.example/"), 3)).toEqual({ ok: false, reason: "url_taken" });
  });

  it("refuses a client of another agency", async () => {
    const otherAgency = await createAgency("other");
    const otherClient = (await createClientRepository(db).create({ agencyId: otherAgency, name: "Client" })).id;

    expect(await createSiteRepository(db).createWithinLimit(newSite("https://a.example/", { clientId: otherClient }), 3)).toEqual({
      ok: false,
      reason: "client_not_found",
    });
  });

  it("has the database refuse a site whose client is in another agency", async () => {
    const otherAgency = await createAgency("other");
    const otherClient = (await createClientRepository(db).create({ agencyId: otherAgency, name: "Client" })).id;

    await expect(db.insert(sites).values(newSite("https://a.example/", { clientId: otherClient }))).rejects.toThrow();
  });

  it("lists only the agency's own sites", async () => {
    const repo = createSiteRepository(db);
    await repo.createWithinLimit(newSite("https://b.example/"), 3);
    await repo.createWithinLimit(newSite("https://a.example/"), 3);

    expect((await repo.listByAgency(agencyId)).map((site) => site.url)).toEqual(["https://a.example/", "https://b.example/"]);
    expect(await repo.listByAgency(await createAgency("empty"))).toEqual([]);
  });

  it("deletes a site only inside its own agency", async () => {
    const repo = createSiteRepository(db);
    const created = await repo.createWithinLimit(newSite("https://a.example/"), 3);
    const siteId = created.ok ? created.site.id : "";

    expect(await repo.deleteInAgency(await createAgency("other"), siteId)).toBe(false);
    expect(await repo.deleteInAgency(agencyId, siteId)).toBe(true);
    expect(await repo.listByAgency(agencyId)).toEqual([]);
  });

  it("frees a place under the limit after a delete", async () => {
    const repo = createSiteRepository(db);
    const created = await repo.createWithinLimit(newSite("https://a.example/"), 1);
    await repo.deleteInAgency(agencyId, created.ok ? created.site.id : "");

    expect(await repo.createWithinLimit(newSite("https://b.example/"), 1)).toMatchObject({ ok: true });
  });
  it("adds a site with a new client in one go", async () => {
    const created = await createSiteRepository(db).createWithNewClient({ agencyId, name: "Shop", url: "https://shop.example/", checkIntervalSeconds: 300 }, "Maple Dental", 3, 3);

    const [client] = await db.select({ id: clients.id, agencyId: clients.agencyId }).from(clients).where(eq(clients.name, "Maple Dental"));
    expect(client).toEqual({ id: expect.any(String), agencyId });
    expect(created).toMatchObject({ ok: true, site: { clientId: client!.id, url: "https://shop.example/" } });
  });

  it("leaves no new client behind when the site is refused", async () => {
    const repo = createSiteRepository(db);
    await repo.createWithinLimit(newSite("https://a.example/"), 3);
    const site = { agencyId, name: "x", checkIntervalSeconds: 300 };

    expect(await repo.createWithNewClient({ ...site, url: "https://a.example/" }, "Taken", 3, 3)).toEqual({ ok: false, reason: "url_taken" });
    expect(await repo.createWithNewClient({ ...site, url: "https://b.example/" }, "Over limit", 1, 3)).toEqual({ ok: false, reason: "limit_reached" });
    expect((await db.select({ name: clients.name }).from(clients)).map((row) => row.name)).toEqual(["Harbour & Co"]);
  });

  it("refuses a new client past the client limit, even with room for sites", async () => {
    const repo = createSiteRepository(db);
    const site = { agencyId, name: "x", checkIntervalSeconds: 300 };

    expect(await repo.createWithNewClient({ ...site, url: "https://b.example/" }, "Second", 3, 1)).toEqual({ ok: false, reason: "client_limit_reached" });
    expect((await db.select({ name: clients.name }).from(clients)).map((row) => row.name)).toEqual(["Harbour & Co"]);
  });
});
