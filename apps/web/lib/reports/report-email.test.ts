import { describe, expect, it } from "vitest";
import { reportEmail } from "./report-email";
import type { ReportView } from "./report-view";

const view: ReportView = {
  agencyName: "Northlane",
  clientName: "Harbour & Co",
  period: "7 December to 13 December 2026",
  uptime: "99.98%",
  summary: "1 outage, 12 minutes down in total",
  sites: [{ id: "a", name: "Main shop", host: "shop.example", uptime: "99.88%", outages: "1 (12 minutes)", response: "182 ms", speed: "91 of 100", certificate: "Valid until 14 March 2027" }],
  outages: [{ key: "k", when: "Wed 9 Dec, 03:12 UTC", site: "Main shop", text: "Down for 12 minutes: it answered with an error status." }],
  previousWeek: null,
  nextWeek: null,
};

describe("reportEmail", () => {
  it("puts the week's figures in the subject and the body, with replies going to the agency", () => {
    const message = reportEmail(view, "it@harbour.example", "owner@northlane.studio", "https://defworker.example/status/northlane/harbour");

    expect(message).toMatchObject({ to: "it@harbour.example", replyTo: "owner@northlane.studio", subject: "Harbour & Co: 99.98% uptime, 7 December to 13 December 2026" });
    expect(message.text).toContain("Weekly website report from Northlane for Harbour & Co");
    expect(message.text).toContain("Main shop (shop.example)\n  Uptime 99.88%, outages: 1 (12 minutes), response 182 ms, mobile speed 91 of 100\n  Certificate: Valid until 14 March 2027");
    expect(message.text).toContain("Wed 9 Dec, 03:12 UTC, Main shop: Down for 12 minutes: it answered with an error status.");
    expect(message.text).toContain("Live status of your sites: https://defworker.example/status/northlane/harbour");
  });

  it("leaves out the reply address and status link when there are none", () => {
    const message = reportEmail({ ...view, outages: [] }, "it@harbour.example", null, null);

    expect(message).not.toHaveProperty("replyTo");
    expect(message.text).toContain("Every site answered all week.");
    expect(message.text).not.toContain("Live status");
  });
});
