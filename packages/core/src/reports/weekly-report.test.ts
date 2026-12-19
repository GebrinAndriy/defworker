import { describe, expect, it } from "vitest";
import { buildWeeklyReport, type ReportData, type ReportSite } from "./weekly-report";

const week = { start: new Date("2026-12-07T00:00:00Z"), end: new Date("2026-12-14T00:00:00Z") };
const at = (value: string) => new Date(`2026-12-${value}Z`);
const site = (id: string, overrides: Partial<ReportSite> = {}): ReportSite => ({
  id,
  name: `Site ${id}`,
  url: `https://${id}.example/`,
  monitoredSince: at("01T00:00:00"),
  certExpiresAt: null,
  avgResponseMs: 120,
  speedScore: null,
  ...overrides,
});
const data = (overrides: Partial<ReportData>): ReportData => ({ agencyName: "Northlane", clientName: "Harbour & Co", ownerEmail: null, statusPath: null, sites: [], outages: [], ...overrides });

describe("buildWeeklyReport", () => {
  it("sums each site's outages inside the week", () => {
    const report = buildWeeklyReport(
      data({
        sites: [site("a"), site("b")],
        outages: [
          { siteId: "a", startedAt: at("09T03:12:00"), resolvedAt: at("09T03:24:00"), cause: "http_status" },
          { siteId: "a", startedAt: at("11T10:00:00"), resolvedAt: at("11T11:00:00"), cause: "timeout" },
        ],
      }),
      week,
    );

    expect(report.sites[0]).toMatchObject({ outages: 2, downMs: 72 * 60_000, uptimeBp: 9928 });
    expect(report.sites[1]).toMatchObject({ outages: 0, downMs: 0, uptimeBp: 10_000 });
    expect(report.uptimeBp).toBe(9964);
    expect(report.downMs).toBe(72 * 60_000);
    expect(report.outages.map((line) => [line.siteName, line.durationMs / 60_000, line.ongoing])).toEqual([
      ["Site a", 12, false],
      ["Site a", 60, false],
    ]);
  });

  it("clips outages that cross the week's edges and marks one still going on", () => {
    const report = buildWeeklyReport(
      data({
        sites: [site("a")],
        outages: [
          { siteId: "a", startedAt: at("13T23:00:00"), resolvedAt: null, cause: "connection" },
          { siteId: "a", startedAt: at("06T23:30:00"), resolvedAt: at("07T00:30:00"), cause: "timeout" },
          { siteId: "a", startedAt: at("05T10:00:00"), resolvedAt: at("05T11:00:00"), cause: "timeout" },
        ],
      }),
      week,
    );

    expect(report.outages.map((line) => [line.durationMs / 60_000, line.ongoing])).toEqual([
      [60, true],
      [30, false],
    ]);
    expect(report.sites[0]!.outages).toBe(2);
  });

  it("weighs a site added mid-week by the time it was watched", () => {
    const report = buildWeeklyReport(
      data({
        sites: [site("old"), site("new", { monitoredSince: at("13T00:00:00") })],
        outages: [{ siteId: "new", startedAt: at("13T00:00:00"), resolvedAt: at("13T12:00:00"), cause: "timeout" }],
      }),
      week,
    );

    expect(report.sites[1]!.uptimeBp).toBe(5000);
    expect(report.uptimeBp).toBe(9375);
  });

  it("has no uptime for a site added after the week", () => {
    const report = buildWeeklyReport(data({ sites: [site("later", { monitoredSince: at("15T00:00:00") })] }), week);

    expect(report.sites[0]!.uptimeBp).toBeNull();
    expect(report.uptimeBp).toBeNull();
  });
});
