import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { users } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createSessionRepository } from "./session-repository";
import { createUserRepository } from "./user-repository";

const now = new Date("2026-12-17T12:00:00Z");
const later = new Date("2027-01-16T12:00:00Z");

describe("session repository", () => {
  let db: Database;
  let close: () => Promise<void>;
  let userId: string;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
    ({ id: userId } = await createUserRepository(db).create({ email: "owner@northlane.studio", passwordHash: "hash" }));
  });

  afterEach(async () => {
    await close();
  });

  it("stores a session under its token hash", async () => {
    const sessions = createSessionRepository(db);

    await sessions.create("token-hash", { userId, expiresAt: later });

    expect(await sessions.find("token-hash")).toEqual({ userId, expiresAt: later });
    expect(await sessions.find("other-hash")).toBeNull();
  });

  it("deletes one session", async () => {
    const sessions = createSessionRepository(db);
    await sessions.create("token-hash", { userId, expiresAt: later });

    await sessions.delete("token-hash");

    expect(await sessions.find("token-hash")).toBeNull();
  });

  it("deletes only the expired sessions", async () => {
    const sessions = createSessionRepository(db);
    await sessions.create("expired", { userId, expiresAt: now });
    await sessions.create("active", { userId, expiresAt: later });

    expect(await sessions.deleteExpired(now)).toBe(1);
    expect(await sessions.find("expired")).toBeNull();
    expect(await sessions.find("active")).not.toBeNull();
  });

  it("ends every session of a deleted user", async () => {
    const sessions = createSessionRepository(db);
    await sessions.create("token-hash", { userId, expiresAt: later });

    await db.delete(users);

    expect(await sessions.find("token-hash")).toBeNull();
  });
});
