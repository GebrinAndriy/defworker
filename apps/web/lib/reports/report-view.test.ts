import type { WeeklyReport } from "@defworker/core";
import { describe, expect, it } from "vitest";
import { reportView } from "./report-view";

const now = new Date("2026-12-17T15:00:00Z");
const report = (overrides: Partial<WeeklyReport> = {}): WeeklyReport => ({
  agencyName: "Northlane",
  clientName: "Harbour & Co",
  ownerEmail: "owner@northlane.studio",
  statusPath: "/status/northlane/harbour-and-co",
  week: { start: new Date("2026-12-07T00:00:00Z"), end: new Date("2026-12-14T00:00:00Z") },
  uptimeBp: 9998,
  downMs: 12 * 60_000,
  sites: [
    { id: "a", name: "Main shop", url: "https://shop.example/", uptimeBp: 9988, outages: 1, downMs: 12 * 60_000, avgResponseMs: 182, speedScore: 91, certExpiresAt: new Date("2027-03-14T00:00:00Z") },
    { id: "b", name: "Blog", url: "https://blog.example/", uptimeBp: null, outages: 0, downMs: 0, avgResponseMs: null, speedScore: null, certExpiresAt: new Date("2026-12-10T00:00:00Z") },
  ],
  outages: [{ siteName: "Main shop", startedAt: new Date("2026-12-09T03:12:00Z"), durationMs: 12 * 60_000, ongoing: false, cause: "http_status" }],
  ...overrides,
});

describe("reportView", () => {
  it("writes the week, the totals and each site in plain words", () => {
    const view = reportView(report(), now);

    expect(view).toMatchObject({ period: "7 December to 13 December 2026", uptime: "99.98%", summary: "1 outage, 12 minutes down in total" });
    expect(view.sites).toEqual([
      { id: "a", name: "Main shop", host: "shop.example", uptime: "99.88%", outages: "1 (12 minutes)", response: "182 ms", speed: "91 of 100", certificate: "Valid until 14 March 2027" },
      { id: "b", name: "Blog", host: "blog.example", uptime: "Added later", outages: "None", response: "–", speed: "–", certificate: "Expired on 10 December 2026" },
    ]);
    expect(view.outages[0]).toMatchObject({ when: "Wed 9 Dec, 03:12 UTC", site: "Main shop", text: "Down for 12 minutes: it answered with an error status." });
  });

  it("links to the weeks around it within the kept history", () => {
    expect(reportView(report(), now)).toMatchObject({ previousWeek: "2026-11-30", nextWeek: null });
    const older = report({ week: { start: new Date("2026-11-30T00:00:00Z"), end: new Date("2026-12-07T00:00:00Z") } });
    expect(reportView(older, now)).toMatchObject({ previousWeek: "2026-11-23", nextWeek: "2026-12-07" });
  });

  it("says when a week had no outages", () => {
    expect(reportView(report({ outages: [], downMs: 0, uptimeBp: 10_000 }), now)).toMatchObject({ uptime: "100%", summary: "No outages this week" });
  });
});
