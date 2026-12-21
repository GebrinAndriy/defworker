import { REPORT_EMAIL_CONFIRM_TTL_MS, type EmailMessage } from "@defworker/core";

const DAYS = REPORT_EMAIL_CONFIRM_TTL_MS / (24 * 60 * 60_000);

export function reportEmailConfirmationMessage(request: { to: string; token: string; clientName: string }, agencyName: string, appUrl: string): EmailMessage {
  return {
    to: request.to,
    subject: `Confirm weekly website reports from ${agencyName}`,
    text: [
      `${agencyName} watches the websites of ${request.clientName} with DefWorker and wants to email you a short report on them every Monday.`,
      `To get the reports, confirm here:\n${appUrl}/reports/confirm?token=${encodeURIComponent(request.token)}`,
      `The link works for ${DAYS} days.`,
      "If you did not expect this, ignore this email. Nothing is sent to this address until you confirm.",
    ].join("\n\n"),
  };
}
