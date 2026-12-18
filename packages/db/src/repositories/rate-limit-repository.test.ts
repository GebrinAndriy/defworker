import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { rateLimitHits } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createRateLimitCounter } from "./rate-limit-repository";

const at = (time: string) => new Date(`2026-12-18T${time}Z`);
const window = (key: string, start: string, end: string) => ({ key, windowStart: at(start), expiresAt: at(end) });

describe("rate limit counter", () => {
  let db: Database;
  let close: () => Promise<void>;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });

  afterEach(async () => {
    await close();
  });

  it("counts hits per key and window", async () => {
    const counter = createRateLimitCounter(db);

    expect(await counter.hit(window("a", "12:00:00", "12:15:00"), at("12:01:00"))).toBe(1);
    expect(await counter.hit(window("a", "12:00:00", "12:15:00"), at("12:02:00"))).toBe(2);
    expect(await counter.hit(window("b", "12:00:00", "12:15:00"), at("12:02:00"))).toBe(1);
  });

  it("drops windows that have ended", async () => {
    const counter = createRateLimitCounter(db);
    await counter.hit(window("a", "12:00:00", "12:15:00"), at("12:01:00"));

    expect(await counter.hit(window("a", "12:15:00", "12:30:00"), at("12:16:00"))).toBe(1);
    expect(await db.select().from(rateLimitHits)).toHaveLength(1);
  });
});
