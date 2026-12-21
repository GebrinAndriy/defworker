import { describe, expect, it } from "vitest";
import { REPORT_EMAIL_CONFIRM_TTL_MS, confirmReportEmail, requestReportEmail, type PendingReportEmail } from "./report-recipient";

const now = new Date("2026-12-21T12:00:00Z");
const hashToken = (token: string) => `hash:${token}`;
const input = { agencyId: "a1", clientId: "c1", email: " IT@Harbour.Example " };

function fakeEmails(client: { name: string; reportEmail: string | null } | null) {
  const saved: PendingReportEmail[] = [];
  return {
    saved,
    findClient: async (agencyId: string, clientId: string) => (agencyId === "a1" && clientId === "c1" ? client : null),
    savePending: async (pending: PendingReportEmail) => void saved.push(pending),
  };
}

describe("requestReportEmail", () => {
  it("keeps a new address pending until its owner confirms", async () => {
    const emails = fakeEmails({ name: "Harbour & Co", reportEmail: null });

    const request = await requestReportEmail({ emails, generateToken: () => "token-1", hashToken }, input, now);

    expect(request).toEqual({ kind: "confirm", to: "it@harbour.example", token: "token-1", clientName: "Harbour & Co" });
    expect(emails.saved).toEqual([{ clientId: "c1", email: "it@harbour.example", tokenHash: "hash:token-1", expiresAt: new Date(now.getTime() + REPORT_EMAIL_CONFIRM_TTL_MS) }]);
  });

  it("sends nothing when the address is already confirmed", async () => {
    const emails = fakeEmails({ name: "Harbour & Co", reportEmail: "it@harbour.example" });

    expect(await requestReportEmail({ emails, generateToken: () => "token-1", hashToken }, input, now)).toEqual({ kind: "unchanged" });
    expect(emails.saved).toEqual([]);
  });

  it("refuses a client of another agency", async () => {
    const emails = fakeEmails({ name: "Harbour & Co", reportEmail: null });

    expect(await requestReportEmail({ emails, generateToken: () => "token-1", hashToken }, { ...input, agencyId: "a2" }, now)).toEqual({ kind: "not_found" });
    expect(emails.saved).toEqual([]);
  });
});

describe("confirmReportEmail", () => {
  it("looks the link up by the token's hash", async () => {
    const confirmed = { agencyName: "Northlane Studio", clientName: "Harbour & Co", email: "it@harbour.example" };
    const emails = { confirm: async (tokenHash: string) => (tokenHash === "hash:token-1" ? confirmed : null) };

    expect(await confirmReportEmail({ emails, hashToken }, "token-1", now)).toEqual(confirmed);
    expect(await confirmReportEmail({ emails, hashToken }, "other", now)).toBeNull();
  });
});
