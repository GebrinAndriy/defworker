import type { IncidentRecord, SiteHealth } from "@defworker/core";
import { describe, expect, it } from "vitest";
import { describeCertificate, formatResponse, siteOverview } from "./site-overview";

const now = new Date("2026-12-17T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 60 * 60_000);

const health = (overrides: Partial<SiteHealth> = {}): SiteHealth => ({
  siteId: "shop",
  status: "up",
  monitoredSince: hoursAgo(24 * 60),
  certExpiresAt: null,
  lastCheck: { checkedAt: hoursAgo(0), outcome: "up", failure: null, statusCode: 200, responseMs: 244 },
  recentChecks: [{ checkedAt: hoursAgo(0), outcome: "up", failure: null, statusCode: 200, responseMs: 244 }],
  ...overrides,
});

const incident = (siteId: string, startHoursAgo: number, endHoursAgo: number | null): IncidentRecord => ({
  id: `${siteId}-${startHoursAgo}`,
  siteId,
  siteName: siteId,
  startedAt: hoursAgo(startHoursAgo),
  resolvedAt: endHoursAgo === null ? null : hoursAgo(endHoursAgo),
  cause: "timeout",
  acknowledgedAt: null,
  acknowledgedBy: null,
});

describe("siteOverview", () => {
  it("shows a healthy site with its last answer and full uptime", () => {
    expect(siteOverview(health(), [], now)).toEqual({
      status: "up",
      statusLabel: "Up",
      lastCheck: "HTTP 200 in 244 ms",
      response: "244 ms",
      uptime: "100%",
      checks: ["up"],
      responseTimes: [244],
      certificate: { state: "unknown", short: "–", long: "Not checked yet" },
    });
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

  it("marks each recent check up, slow or down and keeps the response times of the answered ones", () => {
    const checked = (outcome: "up" | "down", responseMs: number) => ({ checkedAt: now, outcome, failure: outcome === "up" ? null : ("timeout" as const), statusCode: outcome === "up" ? 200 : null, responseMs });
    const overview = siteOverview(health({ recentChecks: [checked("up", 300), checked("up", 2400), checked("down", 10_000)] }), [], now);

    expect(overview.checks).toEqual(["up", "slow", "down"]);
    expect(overview.responseTimes).toEqual([300, 2400, null]);
  });
});

describe("formatResponse", () => {
  const check = { checkedAt: now, failure: null, statusCode: 200 };

  it("shows milliseconds, seconds past one second, and the status code of an error", () => {
    expect(formatResponse({ ...check, outcome: "up", responseMs: 182 })).toBe("182 ms");
    expect(formatResponse({ ...check, outcome: "up", responseMs: 2400 })).toBe("2.4 s");
    expect(formatResponse({ ...check, outcome: "down", failure: "http_status", statusCode: 502, responseMs: 90 })).toBe("502");
    expect(formatResponse({ ...check, outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 })).toBe("Failed");
    expect(formatResponse(null)).toBe("–");
  });
});

describe("describeCertificate", () => {
  const inDays = (count: number) => new Date(now.getTime() + count * 24 * 60 * 60_000);

  it.each([
    [null, { state: "unknown", short: "–", long: "Not checked yet" }],
    [inDays(64), { state: "ok", short: "64 days", long: "Ends in 64 days" }],
    [inDays(1.2), { state: "soon", short: "1 day", long: "Ends in 1 day" }],
    [inDays(-2), { state: "expired", short: "Expired", long: "Expired" }],
  ])("describes a certificate ending %s", (expiresAt, described) => {
    expect(describeCertificate(expiresAt, now)).toEqual(described);
  });
});
