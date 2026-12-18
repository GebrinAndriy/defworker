import type { CheckFailure } from "../checks/http-check";
import type { EmailMessage } from "./email-message";
import type { IncidentNotification } from "./notification-repository";

const CAUSES: Record<CheckFailure, string> = {
  invalid: "its address is not a valid web address",
  not_public: "its address now points to a private network",
  port_not_allowed: "it uses a port we do not check",
  unresolvable: "its domain name does not resolve",
  timeout: "it did not answer within 10 seconds",
  connection: "the connection to it failed",
  http_status: "it answered with an error status",
  too_many_redirects: "it redirects in a loop",
};

export function describeCause(cause: CheckFailure): string {
  return CAUSES[cause];
}

export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hoursText = hours === 1 ? "1 hour" : `${hours} hours`;
  return rest === 0 ? hoursText : `${hoursText} ${rest} min`;
}

export function formatUtcMinute(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export function incidentEmail(notification: IncidentNotification): EmailMessage {
  const { recipient, siteName, siteUrl, startedAt, cause } = notification;

  if (notification.kind === "incident_opened") {
    return {
      to: recipient,
      subject: `Down: ${siteName}`,
      text: [
        `${siteName} (${siteUrl}) has been down since ${formatUtcMinute(startedAt)}: ${describeCause(cause)}.`,
        "We confirmed it with a second check a minute later. We keep checking every minute and will email you when it is back.",
      ].join("\n\n"),
    };
  }

  const { resolvedAt } = notification;
  return {
    to: recipient,
    subject: `Back up: ${siteName}`,
    text: [
      `${siteName} (${siteUrl}) is answering again since ${formatUtcMinute(resolvedAt)}.`,
      `It was down for ${formatDuration(resolvedAt.getTime() - startedAt.getTime())}, from ${formatUtcMinute(startedAt)}: ${describeCause(cause)}.`,
    ].join("\n\n"),
  };
}
