import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, sites } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createClientRepository } from "./client-repository";

describe("client repository", () => {
  let db: Database;
  let close: () => Promise<void>;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });

  afterEach(async () => {
    await close();
  });

  it("lists an agency's clients by name", async () => {
    const [northlane, other] = await db.insert(agencies).values([{ name: "Northlane", slug: "northlane" }, { name: "Other", slug: "other" }]).returning({ id: agencies.id });
    const clients = createClientRepository(db);
    await clients.create({ agencyId: northlane!.id, name: "Pixel Forge" });
    await clients.create({ agencyId: northlane!.id, name: "Harbour & Co" });
    await clients.create({ agencyId: other!.id, name: "Someone else" });

    expect((await clients.listByAgency(northlane!.id)).map((client) => client.name)).toEqual(["Harbour & Co", "Pixel Forge"]);
  });

  it("sets a status slug only inside the agency and only once per agency", async () => {
    const [northlane, other] = await db.insert(agencies).values([{ name: "Northlane", slug: "northlane" }, { name: "Other", slug: "other" }]).returning({ id: agencies.id });
    const clients = createClientRepository(db);
    const harbour = await clients.create({ agencyId: northlane!.id, name: "Harbour & Co" });
    const twin = await clients.create({ agencyId: northlane!.id, name: "Harbour & Co" });
    const theirs = await clients.create({ agencyId: other!.id, name: "Harbour & Co" });

    expect(await clients.setStatusSlug(northlane!.id, harbour.id, "harbour")).toBe("ok");
    expect(await clients.setStatusSlug(northlane!.id, harbour.id, "harbour")).toBe("ok");
    expect(await clients.setStatusSlug(northlane!.id, twin.id, "harbour")).toBe("taken");
    expect(await clients.setStatusSlug(other!.id, theirs.id, "harbour")).toBe("ok");
    expect(await clients.setStatusSlug(other!.id, harbour.id, "elsewhere")).toBe("not_found");

    expect(await clients.setStatusSlug(northlane!.id, harbour.id, null)).toBe("ok");
    expect((await clients.listByAgency(northlane!.id)).map((client) => client.statusSlug)).toEqual([null, null]);
  });

  it("deletes a client with its sites, inside its own agency only", async () => {
    const [northlane, other] = await db.insert(agencies).values([{ name: "Northlane", slug: "northlane" }, { name: "Other", slug: "other" }]).returning({ id: agencies.id });
    const clients = createClientRepository(db);
    const harbour = await clients.create({ agencyId: northlane!.id, name: "Harbour & Co" });
    const maple = await clients.create({ agencyId: northlane!.id, name: "Maple Dental" });
    await db.insert(sites).values([
      { agencyId: northlane!.id, clientId: harbour.id, name: "Shop", url: "https://shop.example/", checkIntervalSeconds: 300 },
      { agencyId: northlane!.id, clientId: maple.id, name: "Clinic", url: "https://clinic.example/", checkIntervalSeconds: 300 },
    ]);

    expect(await clients.deleteInAgency(other!.id, harbour.id)).toBe(false);
    expect(await clients.deleteInAgency(northlane!.id, harbour.id)).toBe(true);

    expect((await clients.listByAgency(northlane!.id)).map((client) => client.name)).toEqual(["Maple Dental"]);
    expect((await db.select({ name: sites.name }).from(sites)).map((site) => site.name)).toEqual(["Clinic"]);
  });
});
