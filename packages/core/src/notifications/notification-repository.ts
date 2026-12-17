import type { CheckFailure } from "../checks/http-check";

export const NOTIFICATION_KINDS = ["incident_opened", "incident_resolved"] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

interface NotificationBase {
  id: string;
  recipient: string;
  siteName: string;
  siteUrl: string;
  startedAt: Date;
  cause: CheckFailure;
}

export type PendingNotification = (NotificationBase & { kind: "incident_opened" }) | (NotificationBase & { kind: "incident_resolved"; resolvedAt: Date });

export interface NotificationRepository {
  // Leases the claimed rows for a while, so a run that dies mid-send lets a later run retry them.
  claimPending(now: Date, limit: number): Promise<PendingNotification[]>;
  markSent(id: string, sentAt: Date): Promise<void>;
  markFailed(id: string, error: string): Promise<void>;
}
