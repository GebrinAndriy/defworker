import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies } from "../schema";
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
});
