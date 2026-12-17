import { describe, expect, it } from "vitest";
import { MAX_SITE_URL_LENGTH, normalizeSiteUrl } from "./site-url";

describe("normalizeSiteUrl", () => {
  it.each([
    ["northlane.studio", "https://northlane.studio/"],
    ["  https://Northlane.Studio/pricing  ", "https://northlane.studio/pricing"],
    ["http://shop.example.com:8080/?ref=1#top", "http://shop.example.com:8080/?ref=1"],
    ["shop.example.com:8443/status", "https://shop.example.com:8443/status"],
    ["кафе.укр", "https://xn--80akn5b.xn--j1amh/"],
  ])("turns %s into %s", (input, expected) => {
    expect(normalizeSiteUrl(input)).toMatchObject({ ok: true, url: expected });
  });

  it.each([
    ["", "invalid"],
    ["not a url", "invalid"],
    ["localhost", "invalid"],
    ["https://example.com.", "invalid"],
    [`https://example.com/${"a".repeat(MAX_SITE_URL_LENGTH)}`, "invalid"],
    ["ftp://example.com", "unsupported_protocol"],
    ["javascript:alert(1)", "unsupported_protocol"],
    ["https://admin:secret@example.com", "has_credentials"],
  ])("refuses %j as %s", (input, reason) => {
    expect(normalizeSiteUrl(input)).toEqual({ ok: false, reason });
  });

  it("gives the hostname for a default site name", () => {
    expect(normalizeSiteUrl("https://www.northlane.studio/blog")).toMatchObject({ hostname: "www.northlane.studio" });
  });
});
