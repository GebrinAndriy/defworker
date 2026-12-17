import type { CheckFailure } from "./checks/http-check";
import type { SiteStatus } from "./incidents/site-status";
import type { Outage } from "./uptime";

export interface StatusPageSite {
  id: string;
  name: string;
  url: string;
  status: SiteStatus;
  monitoredSince: Date;
}

export interface StatusPageIncident extends Outage {
  siteId: string;
  cause: CheckFailure;
}

export interface StatusPageData {
  clientName: string;
  sites: StatusPageSite[];
  // Outages still open or resolved after `since`, newest first.
  incidents: StatusPageIncident[];
}

export interface StatusPageRepository {
  find(agencySlug: string, statusSlug: string, since: Date): Promise<StatusPageData | null>;
}
