import { STATUS_PAGE_DAYS, dayMarks, describeCause, formatDuration, formatUptime, sitesDown, uptimeBasisPoints, type DayMark, type StatusPageData } from "@defworker/core";

const DAY_MS = 24 * 60 * 60_000;
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });

export interface StatusSiteView {
  id: string;
  name: string;
  host: string;
  down: boolean;
  uptime: string;
  days: { mark: DayMark; label: string }[];
}

export interface StatusNoteView {
  key: string;
  day: string;
  text: string;
}

export interface StatusView {
  clientName: string;
  headline: { tone: "up" | "down"; text: string };
  sites: StatusSiteView[];
  notes: StatusNoteView[];
}

export function statusWindowStart(now: Date): Date {
  return new Date(now.getTime() - STATUS_PAGE_DAYS * DAY_MS);
}

function headline(down: number, total: number): StatusView["headline"] {
  if (down === 0) return { tone: "up", text: total === 1 ? "The site is up" : "All sites are up" };
  if (down === total) return { tone: "down", text: total === 1 ? "The site is down" : "All sites are down" };
  return { tone: "down", text: `${down} of ${total} sites are down` };
}

function dayLabel(day: Date, mark: DayMark): string {
  const state = { none: "not watched yet", up: "no downtime", short: "down for under an hour", long: "down for an hour or more" }[mark];
  return `${dayFormat.format(day)}: ${state}`;
}

export function statusView(data: StatusPageData, now: Date): StatusView {
  const from = statusWindowStart(now);
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  const sites = data.sites.map((site) => {
    const outages = data.incidents.filter((incident) => incident.siteId === site.id);
    const watchedFrom = new Date(Math.max(from.getTime(), site.monitoredSince.getTime()));
    const uptime = uptimeBasisPoints(outages, watchedFrom, now);
    const days = dayMarks(outages, site.monitoredSince, now).map((mark, i) => ({
      mark,
      label: dayLabel(new Date(todayStart - (STATUS_PAGE_DAYS - 1 - i) * DAY_MS), mark),
    }));
    return { id: site.id, name: site.name, host: new URL(site.url).host, down: site.status === "down", uptime: uptime === null ? "No data yet" : `${formatUptime(uptime)} uptime`, days };
  });

  const byId = new Map(data.sites.map((site) => [site.id, site]));
  const notes = data.incidents.map((incident) => {
    const site = byId.get(incident.siteId);
    const name = site?.name ?? "A site";
    const cause = describeCause(incident.cause);
    const text = incident.resolvedAt
      ? `${name} was down from ${timeFormat.format(incident.startedAt)} to ${timeFormat.format(incident.resolvedAt)} UTC (${formatDuration(incident.resolvedAt.getTime() - incident.startedAt.getTime())}): ${cause}.`
      : site?.status === "down"
        ? `${name} has been down since ${timeFormat.format(incident.startedAt)} UTC: ${cause}.`
        : `${name} went down at ${timeFormat.format(incident.startedAt)} UTC: ${cause}. It answers again and is being checked.`;
    return { key: `${incident.siteId}-${incident.startedAt.toISOString()}`, day: dayFormat.format(incident.startedAt), text };
  });

  return { clientName: data.clientName, headline: headline(sitesDown(data.sites.map((site) => site.status)), data.sites.length), sites, notes };
}
