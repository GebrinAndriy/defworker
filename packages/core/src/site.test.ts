import { describe, expect, it } from "vitest";
import { addSite, DEFAULT_CHECK_INTERVAL_SECONDS, FREE_PLAN_SITE_LIMIT, type NewSite, type SiteRepository } from "./site";

function fakeSites() {
  const calls: { site: NewSite; limit: number }[] = [];
  const sites: Pick<SiteRepository, "createWithinLimit"> = {
    createWithinLimit: async (site, limit) => {
      calls.push({ site, limit });
      return { ok: true, site: { id: "s1", ...site } };
    },
  };
  return { sites, calls };
}

const input = { agencyId: "a1", clientId: "c1", url: "northlane.studio" };

describe("addSite", () => {
  it("stores the normalized URL with the free plan limit", async () => {
    const { sites, calls } = fakeSites();

    await addSite(sites, input);

    expect(calls).toEqual([
      {
        site: { agencyId: "a1", clientId: "c1", name: "northlane.studio", url: "https://northlane.studio/", checkIntervalSeconds: DEFAULT_CHECK_INTERVAL_SECONDS },
        limit: FREE_PLAN_SITE_LIMIT,
      },
    ]);
  });

  it("keeps a given name, trimmed", async () => {
    const { sites, calls } = fakeSites();

    await addSite(sites, { ...input, name: "  Main shop " });

    expect(calls[0]?.site.name).toBe("Main shop");
  });

  it("refuses a bad URL without touching storage", async () => {
    const { sites, calls } = fakeSites();

    expect(await addSite(sites, { ...input, url: "ftp://example.com" })).toEqual({ ok: false, reason: "invalid_url" });
    expect(calls).toEqual([]);
  });

  it("refuses a name that is too long", async () => {
    const { sites } = fakeSites();

    expect(await addSite(sites, { ...input, name: "x".repeat(81) })).toEqual({ ok: false, reason: "invalid_name" });
  });

  it("passes on what storage decides", async () => {
    const sites: Pick<SiteRepository, "createWithinLimit"> = { createWithinLimit: async () => ({ ok: false, reason: "limit_reached" }) };

    expect(await addSite(sites, input)).toEqual({ ok: false, reason: "limit_reached" });
  });
});
