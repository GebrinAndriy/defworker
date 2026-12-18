import { describe, expect, it } from "vitest";
import { parseReportWeek, reportWeek, weekParam } from "./report-week";

const thursday = new Date("2026-12-17T15:00:00Z");
const week = (start: string, end: string) => ({ start: new Date(`${start}T00:00:00Z`), end: new Date(`${end}T00:00:00Z`) });

describe("reportWeek", () => {
  it("is the last finished Monday-to-Monday week in UTC", () => {
    expect(reportWeek(thursday)).toEqual(week("2026-12-07", "2026-12-14"));
    expect(reportWeek(thursday, 2)).toEqual(week("2026-11-30", "2026-12-07"));
  });

  it("treats Monday itself as the start of a new week, and Sunday as part of it", () => {
    expect(reportWeek(new Date("2026-12-14T00:00:00Z"))).toEqual(week("2026-12-07", "2026-12-14"));
    expect(reportWeek(new Date("2026-12-20T23:59:00Z"))).toEqual(week("2026-12-07", "2026-12-14"));
  });
});

describe("parseReportWeek", () => {
  it("reads the Monday of a finished week", () => {
    expect(parseReportWeek("2026-11-30", thursday)).toEqual(week("2026-11-30", "2026-12-07"));
    expect(weekParam(parseReportWeek("2026-11-30", thursday))).toBe("2026-11-30");
  });

  it.each([undefined, "", "2026-12-01", "2026-12-14", "2025-01-06", "nonsense"])("falls back to last week for %s", (value) => {
    expect(parseReportWeek(value, thursday)).toEqual(week("2026-12-07", "2026-12-14"));
  });
});
