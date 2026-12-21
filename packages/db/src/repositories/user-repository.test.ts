import { EmailTakenError } from "@defworker/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { createTestDb } from "../testing/create-test-db";
import { createSessionRepository } from "./session-repository";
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

  it("finds the credentials by id", async () => {
    const users = createUserRepository(db);
    const { id } = await users.create({ email: "owner@northlane.studio", passwordHash: "hash" });

    expect(await users.findById(id)).toEqual({ id, email: "owner@northlane.studio", passwordHash: "hash" });
  });

  it("replaces the password and ends every session of that user only", async () => {
    const users = createUserRepository(db);
    const sessions = createSessionRepository(db);
    const owner = await users.create({ email: "owner@northlane.studio", passwordHash: "old" });
    const other = await users.create({ email: "dev@northlane.studio", passwordHash: "hash" });
    const expiresAt = new Date("2027-01-21T12:00:00Z");
    await sessions.create("laptop", { userId: owner.id, expiresAt });
    await sessions.create("phone", { userId: owner.id, expiresAt });
    await sessions.create("colleague", { userId: other.id, expiresAt });

    await users.replacePassword(owner.id, "new");

    expect((await users.findById(owner.id))?.passwordHash).toBe("new");
    expect(await sessions.find("laptop")).toBeNull();
    expect(await sessions.find("phone")).toBeNull();
    expect(await sessions.find("colleague")).toEqual({ userId: other.id, expiresAt });
  });
});
