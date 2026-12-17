import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, agencyMembers, users } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createAccountRepository } from "./account-repository";
import { createOwnerAccountRepository } from "./owner-account-repository";

describe("account repository", () => {
  let db: Database;
  let close: () => Promise<void>;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });

  afterEach(async () => {
    await close();
  });

  it("finds the user with their agency and role", async () => {
    const { userId } = await createOwnerAccountRepository(db).createOwner({
      email: "owner@northlane.studio",
      passwordHash: "hash",
      agency: { name: "Northlane Studio", slug: "northlane-studio" },
    });

    expect(await createAccountRepository(db).findByUserId(userId)).toEqual({
      userId,
      email: "owner@northlane.studio",
      role: "owner",
      agency: { id: expect.any(String), name: "Northlane Studio", slug: "northlane-studio", isDemo: false },
    });
  });

  it("finds nothing for a user without an agency", async () => {
    const [user] = await db.insert(users).values({ email: "alone@example.com", passwordHash: "hash" }).returning({ id: users.id });

    expect(await createAccountRepository(db).findByUserId(user!.id)).toBeNull();
  });

  it("finds the demo agency's user, and nobody when there is no demo", async () => {
    const repo = createAccountRepository(db);
    await createOwnerAccountRepository(db).createOwner({ email: "owner@northlane.studio", passwordHash: "hash", agency: { name: "Northlane", slug: "northlane" } });

    expect(await repo.findDemoUserId()).toBeNull();

    const [agency] = await db.insert(agencies).values({ name: "Brightline Studio", slug: "demo", isDemo: true }).returning({ id: agencies.id });
    const [user] = await db.insert(users).values({ email: "demo@example.com", passwordHash: "!" }).returning({ id: users.id });
    await db.insert(agencyMembers).values({ agencyId: agency!.id, userId: user!.id, role: "owner" });

    expect(await repo.findDemoUserId()).toBe(user!.id);
    expect((await repo.findByUserId(user!.id))?.agency.isDemo).toBe(true);
  });

  it("has the database allow only one demo agency", async () => {
    await db.insert(agencies).values({ name: "Demo one", slug: "demo-one", isDemo: true });

    await expect(db.insert(agencies).values({ name: "Demo two", slug: "demo-two", isDemo: true })).rejects.toThrow();
    await db.insert(agencies).values([{ name: "Real one", slug: "real-one" }, { name: "Real two", slug: "real-two" }]);
  });
});
