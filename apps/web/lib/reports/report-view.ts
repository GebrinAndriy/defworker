import { REPORT_WEEKS_BACK, WEEK_MS, describeCause, formatDuration, formatUptime, reportWeek, weekParam, type WeeklyReport } from "@defworker/core";

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const outageTime = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });

export interface ReportSiteView {
  id: string;
  name: string;
  host: string;
  uptime: string;
  outages: string;
  response: string;
  speed: string;
  certificate: string;
}

export interface ReportView {
  agencyName: string;
  clientName: string;
  period: string;
  uptime: string;
  summary: string;
  sites: ReportSiteView[];
  outages: { key: string; when: string; site: string; text: string }[];
  previousWeek: string | null;
  nextWeek: string | null;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function certificateText(expiresAt: Date | null, weekEnd: Date): string {
  if (!expiresAt) return "Not checked";
  return expiresAt.getTime() > weekEnd.getTime() ? `Valid until ${fullDate.format(expiresAt)}` : `Expired on ${fullDate.format(expiresAt)}`;
}

export function reportView(report: WeeklyReport, now: Date): ReportView {
  const { week } = report;
  const lastDay = new Date(week.end.getTime() - 1);
  const totalOutages = report.outages.length;
  const weeksBack = Math.round((reportWeek(now).start.getTime() - week.start.getTime()) / WEEK_MS) + 1;

  return {
    agencyName: report.agencyName,
    clientName: report.clientName,
    period: `${dayMonth.format(week.start)} to ${fullDate.format(lastDay)}`,
    uptime: report.uptimeBp === null ? "–" : formatUptime(report.uptimeBp),
    summary: totalOutages === 0 ? "No outages this week" : `${plural(totalOutages, "outage")}, ${formatDuration(report.downMs)} down in total`,
    sites: report.sites.map((site) => ({
      id: site.id,
      name: site.name,
      host: new URL(site.url).host,
      uptime: site.uptimeBp === null ? "Added later" : formatUptime(site.uptimeBp),
      outages: site.outages === 0 ? "None" : `${site.outages} (${formatDuration(site.downMs)})`,
      response: site.avgResponseMs === null ? "–" : `${site.avgResponseMs} ms`,
      speed: site.speedScore === null ? "–" : `${site.speedScore} of 100`,
      certificate: certificateText(site.certExpiresAt, week.end),
    })),
    outages: report.outages.map((outage, i) => ({
      key: `${outage.startedAt.toISOString()}-${i}`,
      when: `${outageTime.format(outage.startedAt)} UTC`,
      site: outage.siteName,
      text: `Down for ${formatDuration(outage.durationMs)}${outage.ongoing ? ", still down at the end of the week" : ""}: ${describeCause(outage.cause)}.`,
    })),
    previousWeek: weeksBack < REPORT_WEEKS_BACK ? weekParam(reportWeek(now, weeksBack + 1)) : null,
    nextWeek: weeksBack > 1 ? weekParam(reportWeek(now, weeksBack - 1)) : null,
  };
}
