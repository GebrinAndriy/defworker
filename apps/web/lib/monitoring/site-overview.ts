import { describeCause, formatUptime, uptimeBasisPoints, type IncidentRecord, type LastCheck, type SiteHealth, type SiteStatus } from "@defworker/core";

export const UPTIME_WINDOW_DAYS = 30;
// An answer this slow still counts as up, but the strip shows it in amber.
export const SLOW_RESPONSE_MS = 2000;

const STATUS_LABELS: Record<SiteStatus, string> = {
  up: "Up",
  suspected: "Checking again",
  down: "Down",
  recovering: "Recovering",
};

export type CheckMark = "up" | "slow" | "down";

export interface SiteOverview {
  status: SiteStatus;
  statusLabel: string;
  lastCheck: string;
  response: string;
  uptime: string | null;
  checks: CheckMark[];
  responseTimes: (number | null)[];
}

function describeLastCheck(check: LastCheck | null): string {
  if (!check) return "Waiting for the first check";
  if (check.outcome === "up") return `HTTP ${check.statusCode} in ${check.responseMs} ms`;
  if (check.failure === "http_status") return `HTTP ${check.statusCode} after ${check.responseMs} ms`;
  return check.failure ? `Failed: ${describeCause(check.failure)}` : "Failed";
}

export function formatResponse(check: LastCheck | null): string {
  if (!check) return "–";
  if (check.outcome === "down") return check.failure === "http_status" && check.statusCode ? String(check.statusCode) : "Failed";
  return check.responseMs >= 1000 ? `${(check.responseMs / 1000).toFixed(1)} s` : `${check.responseMs} ms`;
}

const markCheck = (check: LastCheck): CheckMark => (check.outcome === "down" ? "down" : check.responseMs >= SLOW_RESPONSE_MS ? "slow" : "up");

export function uptimeWindowStart(now: Date): Date {
  return new Date(now.getTime() - UPTIME_WINDOW_DAYS * 24 * 60 * 60_000);
}

// Uptime counts from when the site was added, so a new site is not charged for the days before it.
export function siteOverview(health: SiteHealth, incidents: readonly IncidentRecord[], now: Date): SiteOverview {
  const from = new Date(Math.max(uptimeWindowStart(now).getTime(), health.monitoredSince.getTime()));
  const uptime = health.lastCheck ? uptimeBasisPoints(incidents.filter((incident) => incident.siteId === health.siteId), from, now) : null;
  return {
    status: health.status,
    statusLabel: STATUS_LABELS[health.status],
    lastCheck: describeLastCheck(health.lastCheck),
    response: formatResponse(health.lastCheck),
    uptime: uptime === null ? null : formatUptime(uptime),
    checks: health.recentChecks.map(markCheck),
    responseTimes: health.recentChecks.map((check) => (check.outcome === "up" ? check.responseMs : null)),
  };
}
