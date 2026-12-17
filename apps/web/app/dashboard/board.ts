import { describeCause, formatDuration, formatUtcMinute, type Client, type IncidentRecord, type Site } from "@defworker/core";
import type { SiteOverview } from "@/lib/monitoring/site-overview";

export interface BoardEvent {
  at: string;
  text: string;
  tone: "down" | "up";
}

export interface BoardSite {
  id: string;
  name: string;
  url: string;
  clientName: string;
  overview: SiteOverview;
  events: BoardEvent[];
}

export interface OpenIncident {
  siteId: string;
  siteName: string;
  startedAt: string;
  cause: string;
}

// The board is a client component, so dates and causes are turned into text on the server.
export function boardSites(clients: Client[], sites: Site[], overviews: ReadonlyMap<string, SiteOverview>, incidents: IncidentRecord[]): BoardSite[] {
  const clientNames = new Map(clients.map((client) => [client.id, client.name]));
  return sites.flatMap((site) => {
    const overview = overviews.get(site.id);
    if (!overview) return [];
    const events = incidents
      .filter((incident) => incident.siteId === site.id)
      .flatMap((incident): BoardEvent[] => {
        const down: BoardEvent = { at: formatUtcMinute(incident.startedAt), text: `Went down: ${describeCause(incident.cause)}`, tone: "down" };
        if (!incident.resolvedAt) return [down];
        const duration = formatDuration(incident.resolvedAt.getTime() - incident.startedAt.getTime());
        return [{ at: formatUtcMinute(incident.resolvedAt), text: `Back up after ${duration}`, tone: "up" }, down];
      });
    return [{ id: site.id, name: site.name, url: site.url, clientName: clientNames.get(site.clientId) ?? "", overview, events }];
  });
}

export function openIncidents(incidents: IncidentRecord[]): OpenIncident[] {
  return incidents
    .filter((incident) => !incident.resolvedAt)
    .map((incident) => ({ siteId: incident.siteId, siteName: incident.siteName, startedAt: incident.startedAt.toISOString(), cause: describeCause(incident.cause) }));
}

