import { describe, expect, it, vi } from "vitest";
import { dayMarks, publishStatusPage, sitesDown, toStatusSlug } from "./status-page";

const now = new Date("2026-12-18T12:00:00Z");
const at = (iso: string) => new Date(iso);

describe("dayMarks", () => {
  it("gives one mark per UTC day with today last", () => {
    const marks = dayMarks([], at("2026-01-01T00:00:00Z"), now, 3);

    expect(marks).toEqual(["up", "up", "up"]);
  });

  it("marks days before the site was added as having no data", () => {
    expect(dayMarks([], at("2026-12-17T08:00:00Z"), now, 3)).toEqual(["none", "up", "up"]);
  });

  it("tells a short outage from one of an hour or more", () => {
    const outages = [
      { startedAt: at("2026-12-16T03:12:00Z"), resolvedAt: at("2026-12-16T03:24:00Z") },
      { startedAt: at("2026-12-18T02:00:00Z"), resolvedAt: at("2026-12-18T03:10:00Z") },
    ];

    expect(dayMarks(outages, at("2026-01-01T00:00:00Z"), now, 3)).toEqual(["short", "up", "long"]);
  });

  it("splits an outage across midnight between the two days", () => {
    const outages = [{ startedAt: at("2026-12-17T23:30:00Z"), resolvedAt: at("2026-12-18T00:45:00Z") }];

    expect(dayMarks(outages, at("2026-01-01T00:00:00Z"), now, 2)).toEqual(["short", "short"]);
  });

  it("counts an open outage up to now", () => {
    const outages = [{ startedAt: at("2026-12-18T10:00:00Z"), resolvedAt: null }];

    expect(dayMarks(outages, at("2026-01-01T00:00:00Z"), now, 1)).toEqual(["long"]);
  });
});

describe("sitesDown", () => {
  it("counts only confirmed outages", () => {
    expect(sitesDown(["up", "suspected", "down", "recovering", "down"])).toBe(2);
  });
});

describe("publishStatusPage", () => {
  const client = { id: "c1", agencyId: "a1", name: "Harbour & Co", statusSlug: null, reportEmail: null, pendingReportEmail: null };

  it("keeps a page that is already on", async () => {
    const setStatusSlug = vi.fn();

    expect(await publishStatusPage({ clients: { setStatusSlug }, slugSuffix: () => "x7k2" }, { ...client, statusSlug: "harbour" })).toEqual({ ok: true, slug: "harbour" });
    expect(setStatusSlug).not.toHaveBeenCalled();
  });

  it("uses the client's name, and a random ending when another client has it", async () => {
    const setStatusSlug = vi.fn().mockResolvedValueOnce("taken").mockResolvedValueOnce("ok");

    expect(await publishStatusPage({ clients: { setStatusSlug }, slugSuffix: () => "x7k2" }, client)).toEqual({ ok: true, slug: "harbour-and-co-x7k2" });
    expect(setStatusSlug).toHaveBeenNthCalledWith(1, "a1", "c1", "harbour-and-co");
  });

  it("gives up for a client the agency does not have", async () => {
    const setStatusSlug = vi.fn().mockResolvedValue("not_found");

    expect(await publishStatusPage({ clients: { setStatusSlug }, slugSuffix: () => "x7k2" }, client)).toEqual({ ok: false });
  });

  it("falls back to a plain slug for names without latin letters", () => {
    expect(toStatusSlug("Клініка")).toBe("client");
  });
});
