import type { EmailMessage } from "./email-message";
import { incidentEmail } from "./incident-email";
import type { NotificationRepository } from "./notification-repository";

export interface DeliveryDeps {
  notifications: NotificationRepository;
  send: (message: EmailMessage) => Promise<void>;
  now: () => Date;
}

export async function deliverNotifications({ notifications, send, now }: DeliveryDeps, limit: number): Promise<{ sent: number; failed: number }> {
  const pending = await notifications.claimPending(now(), limit);
  let sent = 0;
  let failed = 0;

  for (const notification of pending) {
    try {
      await send(incidentEmail(notification));
    } catch (error) {
      failed += 1;
      await notifications.markFailed(notification.id, error instanceof Error ? error.message : String(error));
      continue;
    }
    sent += 1;
    await notifications.markSent(notification.id, now());
  }
  return { sent, failed };
}
