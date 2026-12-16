import { EmailTakenError } from "@defworker/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { createTestDb } from "../testing/create-test-db";
import { createUserRepository } from "./user-repository";

describe("user repository", () => {
  let db: Database;
  let close: () => Promise<void>;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });

  afterEach(async () => {
    await close();
  });

  it("creates a user and finds the credentials by email", async () => {
    const users = createUserRepository(db);

    const { id } = await users.create({ email: "owner@northlane.studio", passwordHash: "hash" });

    expect(await users.findByEmail("owner@northlane.studio")).toEqual({ id, email: "owner@northlane.studio", passwordHash: "hash" });
  });

  it("returns null for an unknown email", async () => {
    expect(await createUserRepository(db).findByEmail("nobody@example.com")).toBeNull();
  });

  it("refuses a second account with the same email", async () => {
    const users = createUserRepository(db);
    await users.create({ email: "owner@northlane.studio", passwordHash: "hash" });

    await expect(users.create({ email: "owner@northlane.studio", passwordHash: "other" })).rejects.toThrow(EmailTakenError);
  });
});
