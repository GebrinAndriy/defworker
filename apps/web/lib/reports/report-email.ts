import type { EmailMessage } from "@defworker/core";
import type { ReportView } from "./report-view";

export function reportEmail(view: ReportView, to: string, replyTo: string | null, statusUrl: string | null): EmailMessage {
  const sites = view.sites.map((site) => [`${site.name} (${site.host})`, `  Uptime ${site.uptime}, outages: ${site.outages}, response ${site.response}, mobile speed ${site.speed}`, `  Certificate: ${site.certificate}`].join("\n"));
  const outages = view.outages.length === 0 ? ["Every site answered all week."] : view.outages.map((outage) => `${outage.when}, ${outage.site}: ${outage.text}`);

  return {
    to,
    ...(replyTo ? { replyTo } : {}),
    subject: `${view.clientName}: ${view.uptime} uptime, ${view.period}`,
    text: [
      `Weekly website report from ${view.agencyName} for ${view.clientName}, ${view.period}.`,
      `${view.uptime} uptime across ${view.sites.length === 1 ? "1 site" : `${view.sites.length} sites`}. ${view.summary}.`,
      ["Sites", ...sites].join("\n\n"),
      ["Outages", ...outages].join("\n"),
      ...(statusUrl ? [`Live status of your sites: ${statusUrl}`] : []),
      `Response is the mean of the week's successful checks. Times are in UTC. Reply to this email to reach ${view.agencyName}.`,
    ].join("\n\n"),
  };
}
