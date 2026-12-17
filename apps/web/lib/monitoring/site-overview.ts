import { describeCause, formatUptime, uptimeBasisPoints, type IncidentRecord, type SiteHealth, type SiteStatus } from "@defworker/core";

export const UPTIME_WINDOW_DAYS = 30;

const STATUS_LABELS: Record<SiteStatus, string> = {
  up: "Up",
  suspected: "Checking again",
  down: "Down",
  recovering: "Recovering",
};

export interface SiteOverview {
  status: SiteStatus;
  statusLabel: string;
  lastCheck: string;
  uptime: string | null;
}

function describeLastCheck(health: SiteHealth): string {
  const check = health.lastCheck;
  if (!check) return "Waiting for the first check";
  if (check.outcome === "up") return `HTTP ${check.statusCode} in ${check.responseMs} ms`;
  if (check.failure === "http_status") return `HTTP ${check.statusCode} after ${check.responseMs} ms`;
  return check.failure ? `Failed: ${describeCause(check.failure)}` : "Failed";
}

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
    lastCheck: describeLastCheck(health),
    uptime: uptime === null ? null : formatUptime(uptime),
  };
}
