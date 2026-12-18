import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, clients, sites } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createCertificateRepository } from "./certificate-repository";

const now = new Date("2026-12-18T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 60 * 60_000);

describe("certificate repository", () => {
  let db: Database;
  let close: () => Promise<void>;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });

  afterEach(async () => {
    await close();
  });

  it("lists https sites not checked lately, never checked first, and saves a result", async () => {
    const [agency] = await db.insert(agencies).values({ name: "Northlane", slug: "northlane" }).returning({ id: agencies.id });
    const [client] = await db.insert(clients).values({ agencyId: agency!.id, name: "Harbour & Co" }).returning({ id: clients.id });
    const owner = { agencyId: agency!.id, clientId: client!.id, checkIntervalSeconds: 300 };
    await db.insert(sites).values([
      { ...owner, name: "old", url: "https://old.example/", certCheckedAt: hoursAgo(30) },
      { ...owner, name: "fresh", url: "https://fresh.example/", certCheckedAt: hoursAgo(2) },
      { ...owner, name: "new", url: "https://new.example/" },
      { ...owner, name: "plain", url: "http://plain.example/" },
    ]);
    const repo = createCertificateRepository(db);

    const due = await repo.dueForCheck(hoursAgo(20), 10);

    expect(due.map((target) => target.url)).toEqual(["https://new.example/", "https://old.example/"]);

    await repo.save(due[0]!.siteId, new Date("2027-02-20T00:00:00Z"), now);
    expect((await repo.dueForCheck(hoursAgo(20), 10)).map((target) => target.url)).toEqual(["https://old.example/"]);
  });
});
