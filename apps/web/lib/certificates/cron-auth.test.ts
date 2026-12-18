import { describe, expect, it } from "vitest";
import { isCronRequest } from "./cron-auth";

const secret = "a".repeat(32);

describe("isCronRequest", () => {
  it("accepts only the exact bearer secret", () => {
    expect(isCronRequest(`Bearer ${secret}`, secret)).toBe(true);
    expect(isCronRequest(`Bearer ${"b".repeat(32)}`, secret)).toBe(false);
    expect(isCronRequest(secret, secret)).toBe(false);
    expect(isCronRequest(null, secret)).toBe(false);
  });

  it("refuses everyone while the secret is missing or short", () => {
    expect(isCronRequest("Bearer ", undefined)).toBe(false);
    expect(isCronRequest("Bearer short", "short")).toBe(false);
  });
});
