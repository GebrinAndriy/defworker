import { describe, expect, it } from "vitest";
import type { EmailMessage } from "./email-message";
import { deliverNotifications } from "./deliver";
import type { NotificationChannel, NotificationRepository, PendingNotification } from "./notification-repository";

const now = new Date("2026-12-17T12:00:00Z");
const pending = (id: string, channel: NotificationChannel, recipient: string): PendingNotification => ({
  id,
  channel,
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
  const claims: { limit: number; channels: readonly NotificationChannel[] }[] = [];
  const notifications: NotificationRepository = {
    claimPending: async (_now, limit, channels) => {
      claims.push({ limit, channels });
      return rows.filter((row) => channels.includes(row.channel)).slice(0, limit);
    },
    markSent: async (id) => void sent.push(id),
    markFailed: async (id, error) => void failed.push({ id, error }),
  };
  return { notifications, sent, failed, claims };
}

describe("deliverNotifications", () => {
  it("sends each claimed notification on its own channel and marks it sent", async () => {
    const { notifications, sent, claims } = fakeNotifications([pending("n1", "email", "a@example.com"), pending("n2", "telegram", "607299479")]);
    const emails: EmailMessage[] = [];
    const telegrams: { chatId: string; text: string }[] = [];

    const result = await deliverNotifications(
      { notifications, senders: { email: async (message) => void emails.push(message), telegram: async (chatId, text) => void telegrams.push({ chatId, text }) }, now: () => now },
      5,
    );

    expect(result).toEqual({ sent: 2, failed: 0 });
    expect(emails.map((message) => message.to)).toEqual(["a@example.com"]);
    expect(telegrams).toEqual([{ chatId: "607299479", text: expect.stringContaining("Main shop is down") }]);
    expect(sent).toEqual(["n1", "n2"]);
    expect(claims).toEqual([{ limit: 5, channels: ["email", "telegram"] }]);
  });

  it("claims only the channels it can send to", async () => {
    const { notifications, claims } = fakeNotifications([pending("n1", "telegram", "607299479")]);

    expect(await deliverNotifications({ notifications, senders: { email: async () => {} }, now: () => now }, 5)).toEqual({ sent: 0, failed: 0 });
    expect(claims).toEqual([{ limit: 5, channels: ["email"] }]);
  });

  it("claims nothing when no channel is set up", async () => {
    const { notifications, claims } = fakeNotifications([pending("n1", "email", "a@example.com")]);

    expect(await deliverNotifications({ notifications, senders: {}, now: () => now }, 5)).toEqual({ sent: 0, failed: 0 });
    expect(claims).toEqual([]);
  });

  it("records a failed send and goes on with the rest", async () => {
    const { notifications, sent, failed } = fakeNotifications([pending("n1", "telegram", "1"), pending("n2", "email", "b@example.com")]);
    const telegram = async () => {
      throw new Error("Telegram sendMessage failed with status 403");
    };

    expect(await deliverNotifications({ notifications, senders: { email: async () => {}, telegram }, now: () => now }, 5)).toEqual({ sent: 1, failed: 1 });
    expect(failed).toEqual([{ id: "n1", error: "Telegram sendMessage failed with status 403" }]);
    expect(sent).toEqual(["n2"]);
  });
});
