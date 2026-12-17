import { describe, expect, it } from "vitest";
import { FULL_UPTIME_BP, formatUptime, uptimeBasisPoints } from "./uptime";

const from = new Date("2026-12-01T00:00:00Z");
const day = 24 * 60 * 60_000;
const to = new Date(from.getTime() + day);
const at = (minutes: number) => new Date(from.getTime() + minutes * 60_000);

describe("uptimeBasisPoints", () => {
  it("has no uptime for an empty window", () => {
    expect(uptimeBasisPoints([], from, from)).toBeNull();
  });

  it("is full without outages", () => {
    expect(uptimeBasisPoints([], from, to)).toBe(FULL_UPTIME_BP);
  });

  it("takes off the time a site was down", () => {
    expect(uptimeBasisPoints([{ startedAt: at(60), resolvedAt: at(60 + 144) }], from, to)).toBe(9000);
  });

  it("counts an open outage up to the end of the window", () => {
    expect(uptimeBasisPoints([{ startedAt: at(720), resolvedAt: null }], from, to)).toBe(5000);
  });

  it("counts only the part of an outage inside the window", () => {
    const outage = { startedAt: new Date(from.getTime() - day), resolvedAt: at(144) };

    expect(uptimeBasisPoints([outage], from, to)).toBe(9000);
  });

  it("ignores outages outside the window", () => {
    expect(uptimeBasisPoints([{ startedAt: new Date(from.getTime() - 2 * day), resolvedAt: new Date(from.getTime() - day) }], from, to)).toBe(FULL_UPTIME_BP);
  });

  it("never rounds one minute of downtime in a day up to full uptime", () => {
    expect(uptimeBasisPoints([{ startedAt: at(0), resolvedAt: at(1) }], from, to)).toBe(9993);
  });

  it("is zero when the site was down the whole time", () => {
    expect(uptimeBasisPoints([{ startedAt: at(-5), resolvedAt: null }], from, to)).toBe(0);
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
