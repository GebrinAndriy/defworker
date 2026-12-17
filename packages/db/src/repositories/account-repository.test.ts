import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { users } from "../schema";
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
      agency: { id: expect.any(String), name: "Northlane Studio", slug: "northlane-studio" },
    });
  });

  it("finds nothing for a user without an agency", async () => {
    const [user] = await db.insert(users).values({ email: "alone@example.com", passwordHash: "hash" }).returning({ id: users.id });

    expect(await createAccountRepository(db).findByUserId(user!.id)).toBeNull();
  });
});
