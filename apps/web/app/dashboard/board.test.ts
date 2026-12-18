import type { IncidentRecord } from "@defworker/core";
import { describe, expect, it } from "vitest";
import { openIncidents } from "./board";

const incident = (overrides: Partial<IncidentRecord>): IncidentRecord => ({
  id: "i1",
  siteId: "s1",
  siteName: "shop",
  startedAt: new Date("2026-12-18T03:12:00Z"),
  resolvedAt: null,
  cause: "timeout",
  acknowledgedAt: null,
  acknowledgedBy: null,
  ...overrides,
});

describe("openIncidents", () => {
  it("keeps only open incidents, with nobody on them yet", () => {
    const listed = openIncidents([incident({}), incident({ id: "i2", resolvedAt: new Date("2026-12-18T03:20:00Z") })]);

    expect(listed).toEqual([{ id: "i1", siteId: "s1", siteName: "shop", startedAt: "2026-12-18T03:12:00.000Z", cause: "it did not answer within 10 seconds", acknowledged: null, answering: false }]);
  });

  it("marks an incident whose site answers again", () => {
    expect(openIncidents([incident({})], new Set(["s1"]))[0]?.answering).toBe(true);
  });

  it("says who acknowledged an incident and when", () => {
    const [listed] = openIncidents([incident({ acknowledgedAt: new Date("2026-12-18T03:14:00Z"), acknowledgedBy: "anna@northlane.studio" })]);

    expect(listed?.acknowledged).toBe("anna@northlane.studio at 03:14 UTC");
  });

  it("still shows an acknowledgement after the member left the agency", () => {
    const [listed] = openIncidents([incident({ acknowledgedAt: new Date("2026-12-18T03:14:00Z") })]);

    expect(listed?.acknowledged).toBe("a former member at 03:14 UTC");
  });
});
