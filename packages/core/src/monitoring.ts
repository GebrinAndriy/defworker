import type { CheckFailure } from "./checks/http-check";
import type { SiteStatus } from "./incidents/site-status";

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
