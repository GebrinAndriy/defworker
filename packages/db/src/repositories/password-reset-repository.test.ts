import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { createTestDb } from "../testing/create-test-db";
import { createPasswordResetRepository } from "./password-reset-repository";
import { createUserRepository } from "./user-repository";

const now = new Date("2026-12-21T12:00:00Z");
const inAnHour = new Date("2026-12-21T13:00:00Z");

describe("password reset repository", () => {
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

  it("hands a link out once", async () => {
    const resets = createPasswordResetRepository(db);
    await resets.save({ tokenHash: "link", userId, expiresAt: inAnHour });

    expect(await resets.consume("link", now)).toEqual({ userId });
    expect(await resets.consume("link", now)).toBeNull();
  });

  it("gives one of two simultaneous clicks the link", async () => {
    const resets = createPasswordResetRepository(db);
    await resets.save({ tokenHash: "link", userId, expiresAt: inAnHour });

    const results = await Promise.all([resets.consume("link", now), resets.consume("link", now)]);

    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("refuses an expired link", async () => {
    const resets = createPasswordResetRepository(db);
    await resets.save({ tokenHash: "link", userId, expiresAt: now });

    expect(await resets.consume("link", now)).toBeNull();
  });

  it("drops the user's older links when one is used", async () => {
    const resets = createPasswordResetRepository(db);
    await resets.save({ tokenHash: "first", userId, expiresAt: inAnHour });
    await resets.save({ tokenHash: "second", userId, expiresAt: inAnHour });

    await resets.consume("second", now);

    expect(await resets.consume("first", now)).toBeNull();
  });
});
