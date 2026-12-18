import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, agencyMembers, clients, notifications, sites, telegramChats, users } from "../schema";
import { createNotificationRepository } from "./notification-repository";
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

    await repo.save(due[0]!.siteId, new Date("2027-02-20T00:00:00Z"), now, null);
    expect((await repo.dueForCheck(hoursAgo(20), 10)).map((target) => target.url)).toEqual(["https://old.example/"]);
  });

  it("queues one alert per person and chat for an expiry date, however often it is re-checked", async () => {
    const [agency] = await db.insert(agencies).values({ name: "Northlane", slug: "northlane" }).returning({ id: agencies.id });
    const [client] = await db.insert(clients).values({ agencyId: agency!.id, name: "Harbour & Co" }).returning({ id: clients.id });
    const [site] = await db.insert(sites).values({ agencyId: agency!.id, clientId: client!.id, name: "Main shop", url: "https://shop.example/", checkIntervalSeconds: 300 }).returning({ id: sites.id });
    const [user] = await db.insert(users).values({ email: "owner@northlane.studio", passwordHash: "h" }).returning({ id: users.id });
    await db.insert(agencyMembers).values({ agencyId: agency!.id, userId: user!.id, role: "owner" });
    await db.insert(telegramChats).values({ agencyId: agency!.id, chatId: 607299479, title: "On call" });
    const repo = createCertificateRepository(db);
    const expiresAt = new Date("2026-12-25T00:00:00Z");

    await repo.save(site!.id, expiresAt, now, "certificate_expiring");
    await repo.save(site!.id, expiresAt, hoursAgo(-24), "certificate_expiring");
    expect(await db.select().from(notifications)).toHaveLength(2);

    await repo.save(site!.id, expiresAt, hoursAgo(-24 * 8), "certificate_expired");
    await repo.save(site!.id, new Date("2027-03-25T00:00:00Z"), hoursAgo(-24 * 9), null);
    expect(await db.select().from(notifications)).toHaveLength(4);

    const claimed = await createNotificationRepository(db).claimPending(new Date("2099-01-01T00:00:00Z"), 10, ["email", "telegram"]);
    expect(claimed).toContainEqual(expect.objectContaining({ kind: "certificate_expiring", channel: "telegram", recipient: "607299479", siteName: "Main shop", certExpiresAt: expiresAt }));
  });

  it("queues nothing for the demo agency", async () => {
    const [agency] = await db.insert(agencies).values({ name: "Brightline", slug: "demo", isDemo: true }).returning({ id: agencies.id });
    const [client] = await db.insert(clients).values({ agencyId: agency!.id, name: "Maple" }).returning({ id: clients.id });
    const [site] = await db.insert(sites).values({ agencyId: agency!.id, clientId: client!.id, name: "Booking", url: "https://book.example/", checkIntervalSeconds: 300 }).returning({ id: sites.id });
    const [user] = await db.insert(users).values({ email: "demo@example.com", passwordHash: "!" }).returning({ id: users.id });
    await db.insert(agencyMembers).values({ agencyId: agency!.id, userId: user!.id, role: "owner" });

    await createCertificateRepository(db).save(site!.id, new Date("2026-12-20T00:00:00Z"), now, "certificate_expiring");

    expect(await db.select().from(notifications)).toHaveLength(0);
  });
});
