import type { StatusPageData } from "@defworker/core";
import { describe, expect, it } from "vitest";
import { statusView } from "./status-view";

const now = new Date("2026-12-18T12:00:00Z");
const site = (id: string, status: "up" | "down" | "suspected" | "recovering" = "up") => ({ id, name: id, url: `https://${id}.example/`, status, monitoredSince: new Date("2026-01-01T00:00:00Z") });

function page(overrides: Partial<StatusPageData>): StatusPageData {
  return { clientName: "Harbour & Co", sites: [site("shop")], incidents: [], ...overrides };
}

describe("statusView", () => {
  it("says all sites are up when none is confirmed down", () => {
    const view = statusView(page({ sites: [site("shop"), site("book", "suspected")] }), now);

    expect(view.headline).toEqual({ tone: "up", text: "All sites are up" });
    expect(view.sites[0]).toMatchObject({ host: "shop.example", uptime: "100% uptime", down: false });
    expect(view.sites[0]?.days).toHaveLength(90);
  });

  it("counts the sites that are down", () => {
    expect(statusView(page({ sites: [site("shop", "down"), site("book")] }), now).headline).toEqual({ tone: "down", text: "1 of 2 sites are down" });
    expect(statusView(page({ sites: [site("shop", "down")] }), now).headline).toEqual({ tone: "down", text: "The site is down" });
  });

  it("writes each outage as a plain sentence under its day", () => {
    const incidents = [
      { siteId: "shop", startedAt: new Date("2026-12-12T03:12:00Z"), resolvedAt: new Date("2026-12-12T03:24:00Z"), cause: "http_status" as const },
      { siteId: "shop", startedAt: new Date("2026-12-18T11:00:00Z"), resolvedAt: null, cause: "timeout" as const },
    ];

    const view = statusView(page({ sites: [site("shop", "down")], incidents }), now);

    expect(view.notes.map(({ day, text }) => ({ day, text }))).toEqual([
      { day: "12 December", text: "shop was down from 03:12 to 03:24 UTC (12 minutes): it answered with an error status." },
      { day: "18 December", text: "shop has been down since 11:00 UTC: it did not answer within 10 seconds." },
    ]);
    expect(view.sites[0]?.uptime).not.toBe("100% uptime");
    expect(view.sites[0]?.days.at(-1)).toEqual({ mark: "long", label: "18 December: down for an hour or more" });
  });

  it("says a site answers again while its outage waits for a second good check", () => {
    const incidents = [{ siteId: "shop", startedAt: new Date("2026-12-18T11:00:00Z"), resolvedAt: null, cause: "timeout" as const }];

    const view = statusView(page({ sites: [site("shop", "recovering")], incidents }), now);

    expect(view.headline.tone).toBe("up");
    expect(view.notes[0]?.text).toBe("shop went down at 11:00 UTC: it did not answer within 10 seconds. It answers again and is being checked.");
  });

  it("measures uptime only from the day a site was added", () => {
    const fresh = { ...site("shop"), monitoredSince: new Date("2026-12-18T11:00:00Z") };

    const view = statusView(page({ sites: [fresh] }), now);

    expect(view.sites[0]?.uptime).toBe("100% uptime");
    expect(view.sites[0]?.days.at(-2)?.mark).toBe("none");
  });
});
