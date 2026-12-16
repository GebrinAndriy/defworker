import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { createTestDb } from "../testing/create-test-db";
import { createPendingSignUpRepository } from "./pending-sign-up-repository";

const now = new Date("2026-12-17T12:00:00Z");
const tomorrow = new Date("2026-12-18T12:00:00Z");
const signUp = { email: "owner@northlane.studio", passwordHash: "hash", agencyName: "Northlane Studio" };

describe("pending sign-up repository", () => {
  let db: Database;
  let close: () => Promise<void>;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });

  afterEach(async () => {
    await close();
  });

  it("hands a sign-up out once", async () => {
    const pending = createPendingSignUpRepository(db);
    await pending.save({ ...signUp, tokenHash: "token-hash", expiresAt: tomorrow });

    expect(await pending.consume("token-hash", now)).toEqual(signUp);
    expect(await pending.consume("token-hash", now)).toBeNull();
  });

  it("gives one of two simultaneous clicks the sign-up", async () => {
    const pending = createPendingSignUpRepository(db);
    await pending.save({ ...signUp, tokenHash: "token-hash", expiresAt: tomorrow });

    const results = await Promise.all([pending.consume("token-hash", now), pending.consume("token-hash", now)]);

    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("refuses an expired link and removes it", async () => {
    const pending = createPendingSignUpRepository(db);
    await pending.save({ ...signUp, tokenHash: "token-hash", expiresAt: now });

    expect(await pending.consume("token-hash", now)).toBeNull();
    expect(await pending.deleteExpired(tomorrow)).toBe(0);
  });

  it("deletes only the expired sign-ups", async () => {
    const pending = createPendingSignUpRepository(db);
    await pending.save({ ...signUp, tokenHash: "old", expiresAt: now });
    await pending.save({ ...signUp, tokenHash: "fresh", expiresAt: tomorrow });

    expect(await pending.deleteExpired(now)).toBe(1);
    expect(await pending.consume("fresh", now)).toEqual(signUp);
  });
});
