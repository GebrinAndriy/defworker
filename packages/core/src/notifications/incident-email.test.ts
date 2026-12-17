import { describe, expect, it } from "vitest";
import { formatDuration, incidentEmail } from "./incident-email";

const startedAt = new Date("2026-12-17T01:17:36Z");
const base = { id: "n1", channel: "email" as const, recipient: "owner@northlane.studio", siteName: "Main shop", siteUrl: "https://shop.northlane.studio/", startedAt, cause: "timeout" as const };

describe("incidentEmail", () => {
  it("says what is down, since when and why", () => {
    const email = incidentEmail({ ...base, kind: "incident_opened" });

    expect(email.to).toBe("owner@northlane.studio");
    expect(email.subject).toBe("Down: Main shop");
    expect(email.text).toContain("Main shop (https://shop.northlane.studio/) has been down since 2026-12-17 01:17 UTC: it did not answer within 10 seconds.");
  });

  it("says how long the outage lasted when the site is back", () => {
    const email = incidentEmail({ ...base, kind: "incident_resolved", resolvedAt: new Date("2026-12-17T02:05:00Z") });

    expect(email.subject).toBe("Back up: Main shop");
    expect(email.text).toContain("answering again since 2026-12-17 02:05 UTC");
    expect(email.text).toContain("It was down for 47 minutes, from 2026-12-17 01:17 UTC");
  });
});

describe("formatDuration", () => {
  it.each([
    [10_000, "1 minute"],
    [60_000, "1 minute"],
    [12 * 60_000, "12 minutes"],
    [60 * 60_000, "1 hour"],
    [135 * 60_000, "2 hours 15 min"],
  ])("formats %i ms as %s", (ms, text) => {
    expect(formatDuration(ms)).toBe(text);
  });
});
