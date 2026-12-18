import { describe, expect, it, vi } from "vitest";
import type { EmailMessage } from "../notifications/email-message";
import { sendWeeklyReports, type ReportDeliveryRepository, type ReportRecipient } from "./report-delivery";

const now = new Date("2026-12-14T07:00:00Z");
const week = { start: new Date("2026-12-07T00:00:00Z"), end: new Date("2026-12-14T00:00:00Z") };
const recipient = (clientId: string): ReportRecipient => ({ clientId, agencyId: "a1", email: `${clientId}@client.example` });

function setup(recipients: ReportRecipient[], claimed: string[] = []) {
  const sentIds: string[] = [];
  const deliveries: ReportDeliveryRepository = {
    due: vi.fn(async () => recipients),
    claim: vi.fn(async (clientId) => !claimed.includes(clientId)),
    markSent: vi.fn(async (clientId) => void sentIds.push(clientId)),
  };
  const compose = vi.fn(async (to: ReportRecipient): Promise<EmailMessage> => ({ to: to.email, subject: "Weekly report", text: "…" }));
  return { deliveries, compose, sentIds };
}

describe("sendWeeklyReports", () => {
  it("sends each due report once and stamps it", async () => {
    const { deliveries, compose, sentIds } = setup([recipient("c1"), recipient("c2")], ["c2"]);
    const send = vi.fn(async () => {});

    expect(await sendWeeklyReports({ deliveries, compose, send, now: () => now }, week, 50)).toEqual({ sent: 1, failed: 0 });
    expect(send).toHaveBeenCalledWith({ to: "c1@client.example", subject: "Weekly report", text: "…" });
    expect(sentIds).toEqual(["c1"]);
    expect(deliveries.due).toHaveBeenCalledWith(week, 50);
  });

  it("leaves a failed send unstamped and goes on with the rest", async () => {
    const { deliveries, compose, sentIds } = setup([recipient("c1"), recipient("c2")]);
    const send = vi.fn(async (message: EmailMessage) => {
      if (message.to.startsWith("c1")) throw new Error("Resend refused the email with status 500");
    });
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await sendWeeklyReports({ deliveries, compose, send, now: () => now }, week, 50)).toEqual({ sent: 1, failed: 1 });
    expect(sentIds).toEqual(["c2"]);
  });
});
