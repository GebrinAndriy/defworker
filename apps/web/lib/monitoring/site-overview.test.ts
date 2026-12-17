import type { IncidentRecord, SiteHealth } from "@defworker/core";
import { describe, expect, it } from "vitest";
import { siteOverview } from "./site-overview";

const now = new Date("2026-12-17T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 60 * 60_000);

const health = (overrides: Partial<SiteHealth> = {}): SiteHealth => ({
  siteId: "shop",
  status: "up",
  monitoredSince: hoursAgo(24 * 60),
  lastCheck: { checkedAt: hoursAgo(0), outcome: "up", failure: null, statusCode: 200, responseMs: 244 },
  ...overrides,
});

const incident = (siteId: string, startHoursAgo: number, endHoursAgo: number | null): IncidentRecord => ({
  id: `${siteId}-${startHoursAgo}`,
  siteId,
  siteName: siteId,
  startedAt: hoursAgo(startHoursAgo),
  resolvedAt: endHoursAgo === null ? null : hoursAgo(endHoursAgo),
  cause: "timeout",
});

describe("siteOverview", () => {
  it("shows a healthy site with its last answer and full uptime", () => {
    expect(siteOverview(health(), [], now)).toEqual({ status: "up", statusLabel: "Up", lastCheck: "HTTP 200 in 244 ms", uptime: "100%" });
  });

  it("waits for the first check before showing uptime", () => {
    expect(siteOverview(health({ lastCheck: null }), [], now)).toMatchObject({ lastCheck: "Waiting for the first check", uptime: null });
  });

  it("explains a failed check", () => {
    const timedOut = health({ status: "suspected", lastCheck: { checkedAt: now, outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 } });
    const erroring = health({ status: "down", lastCheck: { checkedAt: now, outcome: "down", failure: "http_status", statusCode: 503, responseMs: 90 } });

    expect(siteOverview(timedOut, [], now)).toMatchObject({ statusLabel: "Checking again", lastCheck: "Failed: it did not answer within 10 seconds" });
    expect(siteOverview(erroring, [], now)).toMatchObject({ statusLabel: "Down", lastCheck: "HTTP 503 after 90 ms" });
  });

  it("counts only this site's incidents over the last 30 days", () => {
    const incidents = [incident("shop", 72, 0), incident("blog", 300, 0)];

    expect(siteOverview(health(), incidents, now).uptime).toBe("90.00%");
  });

  it("counts uptime from when a new site was added", () => {
    const added = health({ monitoredSince: hoursAgo(10) });

    expect(siteOverview(added, [incident("shop", 1, null)], now).uptime).toBe("90.00%");
  });
});
