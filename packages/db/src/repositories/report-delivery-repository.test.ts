import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, clients } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createReportDeliveryRepository } from "./report-delivery-repository";

const week = { start: new Date("2026-12-07T00:00:00Z"), end: new Date("2026-12-14T00:00:00Z") };
const monday = new Date("2026-12-14T07:00:00Z");
const minutesLater = (minutes: number) => new Date(monday.getTime() + minutes * 60_000);

describe("report delivery repository", () => {
  let db: Database;
  let close: () => Promise<void>;
  let clientId: string;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
    const [agency] = await db.insert(agencies).values({ name: "Northlane", slug: "northlane" }).returning({ id: agencies.id });
    const [demo] = await db.insert(agencies).values({ name: "Brightline", slug: "demo", isDemo: true }).returning({ id: agencies.id });
    const created = new Date("2026-12-01T00:00:00Z");
    const rows = await db
      .insert(clients)
      .values([
        { agencyId: agency!.id, name: "Harbour & Co", reportEmail: "it@harbour.example", createdAt: created },
        { agencyId: agency!.id, name: "No email", createdAt: created },
        { agencyId: agency!.id, name: "Added this week", reportEmail: "new@client.example", createdAt: new Date("2026-12-14T06:00:00Z") },
        { agencyId: demo!.id, name: "Maple Dental", reportEmail: "demo@client.example", createdAt: created },
      ])
      .returning({ id: clients.id });
    clientId = rows[0]!.id;
  });

  afterEach(async () => {
    await close();
  });

  it("lists only clients with an email, outside the demo, that existed during the week", async () => {
    expect(await createReportDeliveryRepository(db).due(week, 10)).toEqual([{ clientId, agencyId: expect.any(String), email: "it@harbour.example" }]);
  });

  it("claims a report once, and drops it from the list once sent", async () => {
    const repo = createReportDeliveryRepository(db);

    expect(await repo.claim(clientId, week, monday)).toBe(true);
    expect(await repo.claim(clientId, week, minutesLater(5))).toBe(false);
    await repo.markSent(clientId, week, minutesLater(1));

    expect(await repo.due(week, 10)).toEqual([]);
    expect(await repo.claim(clientId, week, minutesLater(24 * 60))).toBe(false);
  });

  it("lets a later run take over a claim that was never sent", async () => {
    const repo = createReportDeliveryRepository(db);
    await repo.claim(clientId, week, monday);

    expect(await repo.due(week, 10)).toHaveLength(1);
    expect(await repo.claim(clientId, week, minutesLater(30))).toBe(false);
    expect(await repo.claim(clientId, week, minutesLater(61))).toBe(true);
  });
});
