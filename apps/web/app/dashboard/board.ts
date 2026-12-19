import { describeCause, formatDuration, formatUtcMinute, type Client, type IncidentRecord, type Site, type SpeedResult } from "@defworker/core";
import type { SiteOverview } from "@/lib/monitoring/site-overview";
import { speedView, type SpeedView } from "@/lib/speed/speed-view";

export interface BoardEvent {
  at: string;
  text: string;
  tone: "down" | "up" | "ack";
}

export interface BoardSite {
  id: string;
  name: string;
  url: string;
  clientName: string;
  overview: SiteOverview;
  speed: SpeedView;
  events: BoardEvent[];
}

export interface OpenIncident {
  id: string;
  siteId: string;
  siteName: string;
  startedAt: string;
  cause: string;
  // "anna@northlane.studio at 03:14 UTC", or null while nobody has taken it.
  acknowledged: string | null;
  // The site answers again and waits for a second good check before the incident closes.
  answering: boolean;
}

function acknowledgement(incident: IncidentRecord): string | null {
  if (!incident.acknowledgedAt) return null;
  return `${incident.acknowledgedBy ?? "a former member"} at ${formatUtcMinute(incident.acknowledgedAt).slice(11)}`;
}

// The board is a client component, so dates and causes are turned into text on the server.
export function boardSites(clients: Client[], sites: Site[], overviews: ReadonlyMap<string, SiteOverview>, incidents: IncidentRecord[], speeds: ReadonlyMap<string, SpeedResult[]>): BoardSite[] {
  const clientNames = new Map(clients.map((client) => [client.id, client.name]));
  return sites.flatMap((site) => {
    const overview = overviews.get(site.id);
    if (!overview) return [];
    const events = incidents
      .filter((incident) => incident.siteId === site.id)
      .flatMap((incident): BoardEvent[] => {
        const down: BoardEvent = { at: formatUtcMinute(incident.startedAt), text: `Went down: ${describeCause(incident.cause)}`, tone: "down" };
        const acked: BoardEvent[] = incident.acknowledgedAt
          ? [{ at: formatUtcMinute(incident.acknowledgedAt), text: `Acknowledged by ${incident.acknowledgedBy ?? "a former member"}`, tone: "ack" }]
          : [];
        if (!incident.resolvedAt) return [...acked, down];
        const duration = formatDuration(incident.resolvedAt.getTime() - incident.startedAt.getTime());
        return [{ at: formatUtcMinute(incident.resolvedAt), text: `Back up after ${duration}`, tone: "up" }, ...acked, down];
      });
    return [{ id: site.id, name: site.name, url: site.url, clientName: clientNames.get(site.clientId) ?? "", overview, speed: speedView(speeds.get(site.id) ?? []), events }];
  });
}

export function openIncidents(incidents: IncidentRecord[], recovering: ReadonlySet<string> = new Set()): OpenIncident[] {
  return incidents
    .filter((incident) => !incident.resolvedAt)
    .map((incident) => ({
      id: incident.id,
      siteId: incident.siteId,
      siteName: incident.siteName,
      startedAt: incident.startedAt.toISOString(),
      cause: describeCause(incident.cause),
      acknowledged: acknowledgement(incident),
      answering: recovering.has(incident.siteId),
    }));
}

