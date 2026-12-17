import { describe, expect, it } from "vitest";
import { incidentTelegramText } from "./incident-telegram";

const base = {
  id: "n1",
  channel: "telegram" as const,
  recipient: "607299479",
  siteName: "Main shop",
  siteUrl: "https://shop.northlane.studio/",
  startedAt: new Date("2026-12-17T01:17:36Z"),
  cause: "http_status" as const,
};

describe("incidentTelegramText", () => {
  it("says what is down, since when and why", () => {
    expect(incidentTelegramText({ ...base, kind: "incident_opened" })).toBe(
      "🔴 Main shop is down\nhttps://shop.northlane.studio/\nSince 2026-12-17 01:17 UTC: it answered with an error status.",
    );
  });

  it("says how long the outage lasted", () => {
    expect(incidentTelegramText({ ...base, kind: "incident_resolved", resolvedAt: new Date("2026-12-17T03:32:36Z") })).toBe(
      "🟢 Main shop is back up\nhttps://shop.northlane.studio/\nIt was down for 2 hours 15 min, from 2026-12-17 01:17 UTC: it answered with an error status.",
    );
  });
});
