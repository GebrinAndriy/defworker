import { describe, expect, it } from "vitest";
import { consumeRateLimits, rateLimitWindow, type RateLimitCounter } from "./rate-limit";

const rule = { limit: 2, windowMs: 15 * 60_000 };
const at = (time: string) => new Date(`2026-12-18T${time}Z`);

function memoryCounter() {
  const hits = new Map<string, number>();
  const counter: RateLimitCounter = {
    async hit(window) {
      const id = `${window.key}@${window.windowStart.toISOString()}`;
      hits.set(id, (hits.get(id) ?? 0) + 1);
      return hits.get(id)!;
    },
  };
  return counter;
}

describe("rateLimitWindow", () => {
  it("snaps to the start of a fixed window", () => {
    expect(rateLimitWindow("k", rule, at("12:07:30"))).toEqual({ key: "k", windowStart: at("12:00:00"), expiresAt: at("12:15:00") });
  });
});

describe("consumeRateLimits", () => {
  it("allows attempts up to the limit, then says when the window ends", async () => {
    const counter = memoryCounter();
    const check = [{ key: "ip", rule }];

    expect(await consumeRateLimits(counter, check, at("12:01:00"))).toEqual({ allowed: true });
    expect(await consumeRateLimits(counter, check, at("12:02:00"))).toEqual({ allowed: true });
    expect(await consumeRateLimits(counter, check, at("12:05:00"))).toEqual({ allowed: false, retryAfterMs: 10 * 60_000 });
  });

  it("starts counting again in the next window", async () => {
    const counter = memoryCounter();
    const check = [{ key: "ip", rule }];
    for (const time of ["12:01:00", "12:02:00", "12:03:00"]) await consumeRateLimits(counter, check, at(time));

    expect(await consumeRateLimits(counter, check, at("12:15:00"))).toEqual({ allowed: true });
  });

  it("blocks when any one key is over its limit and counts every key", async () => {
    const counter = memoryCounter();
    const now = at("12:01:00");
    await consumeRateLimits(counter, [{ key: "email", rule }], now);
    await consumeRateLimits(counter, [{ key: "email", rule }], now);

    expect(await consumeRateLimits(counter, [{ key: "fresh-ip", rule }, { key: "email", rule }], now)).toEqual({ allowed: false, retryAfterMs: 14 * 60_000 });
    expect(await consumeRateLimits(counter, [{ key: "fresh-ip", rule }], now)).toEqual({ allowed: true });
    expect(await consumeRateLimits(counter, [{ key: "fresh-ip", rule }], now)).toEqual({ allowed: false, retryAfterMs: 14 * 60_000 });
  });
});
