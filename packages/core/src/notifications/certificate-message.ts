import { certificateStatus } from "../certificates";
import type { EmailMessage } from "./email-message";
import type { CertificateNotification } from "./notification-repository";

const formatDay = (date: Date) => date.toISOString().slice(0, 10);

function daysLeftText(certExpiresAt: Date, now: Date): string {
  const { daysLeft } = certificateStatus(certExpiresAt, now);
  if (!daysLeft) return "today";
  return daysLeft === 1 ? "in 1 day" : `in ${daysLeft} days`;
}

export function certificateEmail(notification: CertificateNotification, now: Date): EmailMessage {
  const { recipient, siteName, siteUrl, certExpiresAt } = notification;
  if (notification.kind === "certificate_expired") {
    return {
      to: recipient,
      subject: `Certificate expired: ${siteName}`,
      text: [
        `The SSL certificate of ${siteName} (${siteUrl}) expired on ${formatDay(certExpiresAt)}. Browsers now warn visitors that the site is not secure.`,
        "Renew it with your host or certificate provider. We read the certificate once a day and will show the new date on the dashboard.",
      ].join("\n\n"),
    };
  }
  return {
    to: recipient,
    subject: `Certificate expires ${daysLeftText(certExpiresAt, now)}: ${siteName}`,
    text: [
      `The SSL certificate of ${siteName} (${siteUrl}) expires on ${formatDay(certExpiresAt)}, ${daysLeftText(certExpiresAt, now)}.`,
      "If it renews automatically, check that the renewal works. If not, renew it before that day, or browsers will warn visitors that the site is not secure.",
    ].join("\n\n"),
  };
}

export function certificateTelegramText(notification: CertificateNotification, now: Date): string {
  const { siteName, siteUrl, certExpiresAt } = notification;
  if (notification.kind === "certificate_expired") {
    return [`🔒 ${siteName}: certificate expired`, siteUrl, `It expired on ${formatDay(certExpiresAt)}. Browsers now warn visitors.`].join("\n");
  }
  return [`🔒 ${siteName}: certificate expires ${daysLeftText(certExpiresAt, now)}`, siteUrl, `Valid until ${formatDay(certExpiresAt)}.`].join("\n");
}
