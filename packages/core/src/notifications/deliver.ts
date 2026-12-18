import type { EmailMessage } from "./email-message";
import { certificateEmail, certificateTelegramText } from "./certificate-message";
import { incidentEmail } from "./incident-email";
import { incidentTelegramText } from "./incident-telegram";
import type { CertificateNotification, NotificationChannel, NotificationRepository, PendingNotification } from "./notification-repository";

export interface Senders {
  email?: (message: EmailMessage) => Promise<void>;
  telegram?: (chatId: string, text: string) => Promise<void>;
}

export interface DeliveryDeps {
  notifications: NotificationRepository;
  senders: Senders;
  now: () => Date;
}

function isCertificate(notification: PendingNotification): notification is CertificateNotification {
  return notification.kind === "certificate_expiring" || notification.kind === "certificate_expired";
}

async function sendOne(senders: Senders, notification: PendingNotification, now: Date): Promise<void> {
  if (notification.channel === "email" && senders.email) {
    return senders.email(isCertificate(notification) ? certificateEmail(notification, now) : incidentEmail(notification));
  }
  if (notification.channel === "telegram" && senders.telegram) {
    const text = isCertificate(notification) ? certificateTelegramText(notification, now) : incidentTelegramText(notification);
    return senders.telegram(notification.recipient, text);
  }
  throw new Error(`No sender for ${notification.channel}`);
}

export async function deliverNotifications({ notifications, senders, now }: DeliveryDeps, limit: number): Promise<{ sent: number; failed: number }> {
  const channels = (Object.keys(senders) as NotificationChannel[]).filter((channel) => senders[channel]);
  if (channels.length === 0) return { sent: 0, failed: 0 };

  const pending = await notifications.claimPending(now(), limit, channels);
  let sent = 0;
  let failed = 0;

  for (const notification of pending) {
    try {
      await sendOne(senders, notification, now());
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
