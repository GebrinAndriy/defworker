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
  return { sites, calls, resolve: async () => ["93.184.216.34"] };
}

const input = { agencyId: "a1", clientId: "c1", url: "northlane.studio" };

describe("addSite", () => {
  it("stores the normalized URL with the free plan limit", async () => {
    const deps = fakeSites();

    await addSite(deps, input);

    expect(deps.calls).toEqual([
      {
        site: { agencyId: "a1", clientId: "c1", name: "northlane.studio", url: "https://northlane.studio/", checkIntervalSeconds: DEFAULT_CHECK_INTERVAL_SECONDS },
        limit: FREE_PLAN_SITE_LIMIT,
      },
    ]);
  });

  it("keeps a given name, trimmed", async () => {
    const deps = fakeSites();

    await addSite(deps, { ...input, name: "  Main shop " });

    expect(deps.calls[0]?.site.name).toBe("Main shop");
  });

  it("refuses a bad URL without touching storage", async () => {
    const deps = fakeSites();

    expect(await addSite(deps, { ...input, url: "ftp://example.com" })).toEqual({ ok: false, reason: "invalid_url" });
    expect(deps.calls).toEqual([]);
  });

  it("refuses a name that is too long", async () => {
    const deps = fakeSites();

    expect(await addSite(deps, { ...input, name: "x".repeat(81) })).toEqual({ ok: false, reason: "invalid_name" });
  });

  it("passes on what storage decides", async () => {
    const sites: Pick<SiteRepository, "createWithinLimit"> = { createWithinLimit: async () => ({ ok: false, reason: "limit_reached" }) };

    expect(await addSite({ sites, resolve: async () => ["93.184.216.34"] }, input)).toEqual({ ok: false, reason: "limit_reached" });
  });

  it("refuses a site that points into a private network", async () => {
    const deps = { ...fakeSites(), resolve: async () => ["192.168.1.1"] };

    expect(await addSite(deps, input)).toEqual({ ok: false, reason: "not_public" });
    expect(deps.calls).toEqual([]);
  });

  it("refuses an address on a port the checker does not use", async () => {
    expect(await addSite(fakeSites(), { ...input, url: "northlane.studio:22" })).toEqual({ ok: false, reason: "port_not_allowed" });
  });
});
