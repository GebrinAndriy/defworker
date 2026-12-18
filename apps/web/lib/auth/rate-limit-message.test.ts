import { describe, expect, it } from "vitest";
import { tooManyAttemptsMessage } from "./rate-limit-message";

describe("tooManyAttemptsMessage", () => {
  it.each([
    [1_000, "Too many attempts. Try again in 1 minute."],
    [60_000, "Too many attempts. Try again in 1 minute."],
    [14 * 60_000 + 1, "Too many attempts. Try again in 15 minutes."],
  ])("rounds %d ms up to whole minutes", (retryAfterMs, message) => {
    expect(tooManyAttemptsMessage(retryAfterMs)).toBe(message);
  });
});
