import { describe, expect, it } from "vitest";
import { FULL_UPTIME_BP, formatUptime, uptimeBasisPoints } from "./uptime";

const checks = (passed: number, failed: number) => [
  ...Array.from({ length: passed }, () => ({ outcome: "up" as const })),
  ...Array.from({ length: failed }, () => ({ outcome: "down" as const })),
];

describe("uptimeBasisPoints", () => {
  it("has no uptime before the first check", () => {
    expect(uptimeBasisPoints([])).toBeNull();
  });

  it("is full when every check passed", () => {
    expect(uptimeBasisPoints(checks(1440, 0))).toBe(FULL_UPTIME_BP);
  });

  it("is zero when every check failed", () => {
    expect(uptimeBasisPoints(checks(0, 5))).toBe(0);
  });

  it("counts one failed minute in a day", () => {
    expect(uptimeBasisPoints(checks(1439, 1))).toBe(9993);
  });

  it("never rounds a single failure up to full uptime", () => {
    expect(uptimeBasisPoints(checks(99_999, 1))).toBe(9999);
  });
});

describe("formatUptime", () => {
  it.each([
    [10_000, "100%"],
    [9993, "99.93%"],
    [9990, "99.90%"],
    [9905, "99.05%"],
    [0, "0.00%"],
  ])("shows %i basis points as %s", (basisPoints, expected) => {
    expect(formatUptime(basisPoints)).toBe(expected);
  });

  it.each([-1, 10_001, 99.5, Number.NaN])("rejects %s", (basisPoints) => {
    expect(() => formatUptime(basisPoints)).toThrow(RangeError);
  });
});
