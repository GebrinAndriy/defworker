import type { CheckFailure } from "./checks/http-check";
import type { SiteStatus } from "./incidents/site-status";

export const RECENT_CHECKS = 30;

export interface LastCheck {
  checkedAt: Date;
  outcome: "up" | "down";
  failure: CheckFailure | null;
  statusCode: number | null;
  responseMs: number;
}

export interface SiteHealth {
  siteId: string;
  status: SiteStatus;
  monitoredSince: Date;
  lastCheck: LastCheck | null;
  // Up to RECENT_CHECKS, oldest first, so the newest is drawn on the right.
  recentChecks: LastCheck[];
}

export interface IncidentRecord {
  id: string;
  siteId: string;
  siteName: string;
  startedAt: Date;
  resolvedAt: Date | null;
  cause: CheckFailure;
}

export interface MonitoringRepository {
  healthByAgency(agencyId: string): Promise<SiteHealth[]>;
  // Incidents still open or resolved after `since`, newest first.
  incidentsSince(agencyId: string, since: Date): Promise<IncidentRecord[]>;
}
