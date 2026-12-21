import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, clients } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createClientRepository } from "./client-repository";
import { createReportEmailRepository } from "./report-email-repository";

const now = new Date("2026-12-21T12:00:00Z");
const nextWeek = new Date("2026-12-28T12:00:00Z");

describe("report email repository", () => {
  let db: Database;
  let close: () => Promise<void>;
  let agencyId: string;
  let clientId: string;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
    const [agency] = await db.insert(agencies).values({ name: "Northlane Studio", slug: "northlane" }).returning({ id: agencies.id });
    agencyId = agency!.id;
    const [client] = await db.insert(clients).values({ agencyId, name: "Harbour & Co" }).returning({ id: clients.id });
    clientId = client!.id;
  });

  afterEach(async () => {
    await close();
  });

  const reportEmail = async () => (await createReportEmailRepository(db).findClient(agencyId, clientId))?.reportEmail;

  it("sets the address only once its owner confirms", async () => {
    const emails = createReportEmailRepository(db);
    await emails.savePending({ clientId, email: "it@harbour.example", tokenHash: "link", expiresAt: nextWeek });

    expect(await reportEmail()).toBeNull();
    expect(await emails.confirm("link", now)).toEqual({ agencyName: "Northlane Studio", clientName: "Harbour & Co", email: "it@harbour.example" });
    expect(await reportEmail()).toBe("it@harbour.example");
    expect(await emails.confirm("link", now)).toBeNull();
  });

  it("keeps one pending address per client, the latest", async () => {
    const emails = createReportEmailRepository(db);
    await emails.savePending({ clientId, email: "typo@harbour.example", tokenHash: "first", expiresAt: nextWeek });
    await emails.savePending({ clientId, email: "it@harbour.example", tokenHash: "second", expiresAt: nextWeek });

    expect(await emails.confirm("first", now)).toBeNull();
    expect((await createClientRepository(db).listByAgency(agencyId))[0]?.pendingReportEmail).toBe("it@harbour.example");
    expect((await emails.confirm("second", now))?.email).toBe("it@harbour.example");
  });

  it("refuses an expired link", async () => {
    const emails = createReportEmailRepository(db);
    await emails.savePending({ clientId, email: "it@harbour.example", tokenHash: "link", expiresAt: now });

    expect(await emails.confirm("link", now)).toBeNull();
    expect(await reportEmail()).toBeNull();
  });

  it("turns reports off and drops a pending address, in its own agency only", async () => {
    const emails = createReportEmailRepository(db);
    await emails.savePending({ clientId, email: "it@harbour.example", tokenHash: "link", expiresAt: nextWeek });
    await emails.confirm("link", now);
    await emails.savePending({ clientId, email: "new@harbour.example", tokenHash: "next", expiresAt: nextWeek });

    expect(await emails.turnOff(crypto.randomUUID(), clientId)).toBe(false);
    expect(await emails.turnOff(agencyId, clientId)).toBe(true);

    expect(await reportEmail()).toBeNull();
    expect(await emails.confirm("next", now)).toBeNull();
  });
});
