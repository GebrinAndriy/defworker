import { describe, expect, it } from "vitest";
import type { EmailMessage } from "./email-message";
import { deliverNotifications } from "./deliver";
import type { NotificationRepository, PendingNotification } from "./notification-repository";

const now = new Date("2026-12-17T12:00:00Z");
const pending = (id: string, recipient: string): PendingNotification => ({
  id,
  kind: "incident_opened",
  recipient,
  siteName: "Main shop",
  siteUrl: "https://shop.northlane.studio/",
  startedAt: now,
  cause: "timeout",
});

function fakeNotifications(rows: PendingNotification[]) {
  const sent: string[] = [];
  const failed: { id: string; error: string }[] = [];
  const claims: number[] = [];
  const notifications: NotificationRepository = {
    claimPending: async (_now, limit) => {
      claims.push(limit);
      return rows.slice(0, limit);
    },
    markSent: async (id) => void sent.push(id),
    markFailed: async (id, error) => void failed.push({ id, error }),
  };
  return { notifications, sent, failed, claims };
}

describe("deliverNotifications", () => {
  it("sends each claimed email and marks it sent", async () => {
    const { notifications, sent, claims } = fakeNotifications([pending("n1", "a@example.com"), pending("n2", "b@example.com")]);
    const outbox: EmailMessage[] = [];

    expect(await deliverNotifications({ notifications, send: async (message) => void outbox.push(message), now: () => now }, 5)).toEqual({ sent: 2, failed: 0 });
    expect(outbox.map((message) => message.to)).toEqual(["a@example.com", "b@example.com"]);
    expect(sent).toEqual(["n1", "n2"]);
    expect(claims).toEqual([5]);
  });

  it("records a failed send and goes on with the rest", async () => {
    const { notifications, sent, failed } = fakeNotifications([pending("n1", "bad@example.com"), pending("n2", "b@example.com")]);
    const send = async (message: EmailMessage) => {
      if (message.to === "bad@example.com") throw new Error("Resend refused the email with status 422");
    };

    expect(await deliverNotifications({ notifications, send, now: () => now }, 5)).toEqual({ sent: 1, failed: 1 });
    expect(failed).toEqual([{ id: "n1", error: "Resend refused the email with status 422" }]);
    expect(sent).toEqual(["n2"]);
  });
});
