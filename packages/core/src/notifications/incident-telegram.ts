import { describeCause, formatDuration, formatUtcMinute } from "./incident-email";
import type { IncidentNotification } from "./notification-repository";

export function incidentTelegramText(notification: IncidentNotification): string {
  const { siteName, siteUrl, startedAt, cause } = notification;

  if (notification.kind === "incident_opened") {
    return [`🔴 ${siteName} is down`, siteUrl, `Since ${formatUtcMinute(startedAt)}: ${describeCause(cause)}.`].join("\n");
  }
  const lasted = formatDuration(notification.resolvedAt.getTime() - startedAt.getTime());
  return [`🟢 ${siteName} is back up`, siteUrl, `It was down for ${lasted}, from ${formatUtcMinute(startedAt)}: ${describeCause(cause)}.`].join("\n");
}
