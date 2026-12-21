import { describe, expect, it } from "vitest";
import { reportEmailConfirmationMessage } from "./report-email-confirmation";

describe("reportEmailConfirmationMessage", () => {
  it("says who asks, links to the confirm page and promises nothing is sent without it", () => {
    const message = reportEmailConfirmationMessage({ to: "it@harbour.example", token: "abc_-123", clientName: "Harbour & Co" }, "Northlane Studio", "https://defworker.app");

    expect(message.to).toBe("it@harbour.example");
    expect(message.subject).toBe("Confirm weekly website reports from Northlane Studio");
    expect(message.text).toContain("Northlane Studio watches the websites of Harbour & Co");
    expect(message.text).toContain("https://defworker.app/reports/confirm?token=abc_-123");
    expect(message.text).toContain("works for 7 days");
    expect(message.text).toContain("Nothing is sent to this address until you confirm");
  });
});
