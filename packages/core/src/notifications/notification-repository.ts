import type { CheckFailure } from "../checks/http-check";

export const NOTIFICATION_KINDS = ["incident_opened", "incident_resolved"] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const NOTIFICATION_CHANNELS = ["email", "telegram"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

interface NotificationBase {
  id: string;
  channel: NotificationChannel;
  // An email address or a Telegram chat id, depending on the channel.
  recipient: string;
  siteName: string;
  siteUrl: string;
  startedAt: Date;
  cause: CheckFailure;
}

export type PendingNotification = (NotificationBase & { kind: "incident_opened" }) | (NotificationBase & { kind: "incident_resolved"; resolvedAt: Date });

export interface NotificationRepository {
  // Leases the claimed rows for a while, so a run that dies mid-send lets a later run retry them.
  // Only the channels this run can send to, so rows for a channel that is not set up are left alone.
  claimPending(now: Date, limit: number, channels: readonly NotificationChannel[]): Promise<PendingNotification[]>;
  markSent(id: string, sentAt: Date): Promise<void>;
  markFailed(id: string, error: string): Promise<void>;
}
