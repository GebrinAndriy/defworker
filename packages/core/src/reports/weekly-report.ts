import type { CheckFailure } from "../checks/http-check";
import { FULL_UPTIME_BP, uptimeBasisPoints, type Outage } from "../uptime";
import type { ReportWeek } from "./report-week";

export interface ReportOutage extends Outage {
  siteId: string;
  cause: CheckFailure;
}

export interface ReportSite {
  id: string;
  name: string;
  url: string;
  monitoredSince: Date;
  certExpiresAt: Date | null;
  // Mean response time of the week's successful checks, null when there were none.
  avgResponseMs: number | null;
  // The newest PageSpeed score measured before the week ended.
  speedScore: number | null;
}

export interface ReportData {
  agencyName: string;
  clientName: string;
  // The agency owner's address, so a client who replies to the email reaches the agency.
  ownerEmail: string | null;
  // The client's public status page, while it is on.
  statusPath: string | null;
  sites: ReportSite[];
  // Outages that overlap the week, newest first.
  outages: ReportOutage[];
}

export interface ReportRepository {
  // Scoped by agency, so another agency's client id finds nothing.
  find(agencyId: string, clientId: string, week: ReportWeek): Promise<ReportData | null>;
}

export interface SiteSummary {
  id: string;
  name: string;
  url: string;
  uptimeBp: number | null;
  outages: number;
  downMs: number;
  avgResponseMs: number | null;
  speedScore: number | null;
  certExpiresAt: Date | null;
}

export interface OutageLine {
  siteName: string;
  startedAt: Date;
  // Clipped to the week, so an outage that runs past Sunday shows the part inside it.
  durationMs: number;
  ongoing: boolean;
  cause: CheckFailure;
}

export interface WeeklyReport {
  agencyName: string;
  clientName: string;
  ownerEmail: string | null;
  statusPath: string | null;
  week: ReportWeek;
  uptimeBp: number | null;
  downMs: number;
  sites: SiteSummary[];
  outages: OutageLine[];
}

function clippedMs(outage: Outage, from: number, to: number): number {
  const start = Math.max(outage.startedAt.getTime(), from);
  const end = Math.min(outage.resolvedAt?.getTime() ?? to, to);
  return Math.max(end - start, 0);
}

export function buildWeeklyReport(data: ReportData, week: ReportWeek): WeeklyReport {
  const weekEnd = week.end.getTime();
  let watchedMs = 0;
  let downMs = 0;

  const sites = data.sites.map((site): SiteSummary => {
    const from = Math.max(site.monitoredSince.getTime(), week.start.getTime());
    const outages = data.outages.filter((outage) => outage.siteId === site.id && clippedMs(outage, from, weekEnd) > 0);
    const siteDownMs = outages.reduce((sum, outage) => sum + clippedMs(outage, from, weekEnd), 0);
    if (from < weekEnd) {
      watchedMs += weekEnd - from;
      downMs += siteDownMs;
    }
    return {
      id: site.id,
      name: site.name,
      url: site.url,
      uptimeBp: uptimeBasisPoints(outages, new Date(from), week.end),
      outages: outages.length,
      downMs: siteDownMs,
      avgResponseMs: site.avgResponseMs,
      speedScore: site.speedScore,
      certExpiresAt: site.certExpiresAt,
    };
  });

  const names = new Map(data.sites.map((site) => [site.id, site.name]));
  const outages = data.outages
    .map((outage) => ({ outage, durationMs: clippedMs(outage, week.start.getTime(), weekEnd) }))
    .filter(({ outage, durationMs }) => durationMs > 0 && names.has(outage.siteId))
    .map(({ outage, durationMs }) => ({
      siteName: names.get(outage.siteId)!,
      startedAt: outage.startedAt,
      durationMs,
      ongoing: !outage.resolvedAt || outage.resolvedAt.getTime() > weekEnd,
      cause: outage.cause,
    }));

  return {
    agencyName: data.agencyName,
    clientName: data.clientName,
    ownerEmail: data.ownerEmail,
    statusPath: data.statusPath,
    week,
    // Weighted by how long each site was watched, so a site added on Friday counts for three days.
    uptimeBp: watchedMs > 0 ? Math.floor(((watchedMs - downMs) * FULL_UPTIME_BP) / watchedMs) : null,
    downMs,
    sites,
    outages,
  };
}
