import type { EmailMessage } from "../notifications/email-message";
import type { ReportWeek } from "./report-week";

// A claim older than this belongs to a run that died mid-send, so a later run may take it over.
export const REPORT_CLAIM_TTL_MS = 60 * 60_000;

export interface ReportRecipient {
  clientId: string;
  agencyId: string;
  email: string;
}

export interface ReportDeliveryRepository {
  // Clients with a report email, outside the demo agency, whose report for the week is not sent yet.
  due(week: ReportWeek, limit: number): Promise<ReportRecipient[]>;
  claim(clientId: string, week: ReportWeek, now: Date): Promise<boolean>;
  markSent(clientId: string, week: ReportWeek, sentAt: Date): Promise<void>;
}

export interface ReportDeliveryDeps {
  deliveries: ReportDeliveryRepository;
  compose: (recipient: ReportRecipient, week: ReportWeek) => Promise<EmailMessage | null>;
  send: (message: EmailMessage) => Promise<void>;
  now: () => Date;
}

// A failed send keeps its claim unstamped, so the next daily run sends it again.
export async function sendWeeklyReports({ deliveries, compose, send, now }: ReportDeliveryDeps, week: ReportWeek, limit: number): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  for (const recipient of await deliveries.due(week, limit)) {
    if (!(await deliveries.claim(recipient.clientId, week, now()))) continue;
    const message = await compose(recipient, week);
    if (!message) continue;
    try {
      await send(message);
    } catch (error) {
      failed += 1;
      console.error(`Weekly report for client ${recipient.clientId} was not sent`, error);
      continue;
    }
    await deliveries.markSent(recipient.clientId, week, now());
    sent += 1;
  }
  return { sent, failed };
}
