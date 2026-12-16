import { describe, expect, it } from "vitest";
import { MAX_AGENCY_SLUG_LENGTH, toAgencySlug, withSlugSuffix } from "./agency-slug";

describe("toAgencySlug", () => {
  it.each([
    ["Northlane Studio", "northlane-studio"],
    ["  Harbour & Co.  ", "harbour-and-co"],
    ["Café Créatif", "cafe-creatif"],
    ["Pixel//Forge 2026", "pixel-forge-2026"],
  ])("turns %j into %j", (name, slug) => {
    expect(toAgencySlug(name)).toBe(slug);
  });

  it("falls back when nothing latin is left", () => {
    expect(toAgencySlug("Студія Київ")).toBe("agency");
    expect(toAgencySlug("!!!")).toBe("agency");
  });

  it("keeps slugs short and never ends one on a dash", () => {
    const slug = toAgencySlug(`${"a".repeat(39)} studio`);

    expect(slug.length).toBeLessThanOrEqual(MAX_AGENCY_SLUG_LENGTH);
    expect(slug).toBe("a".repeat(39));
  });
});

describe("withSlugSuffix", () => {
  it("adds the suffix and stays within the limit", () => {
    expect(withSlugSuffix("northlane-studio", "x7k2")).toBe("northlane-studio-x7k2");
    expect(withSlugSuffix("a".repeat(40), "x7k2")).toHaveLength(MAX_AGENCY_SLUG_LENGTH);
  });
});
