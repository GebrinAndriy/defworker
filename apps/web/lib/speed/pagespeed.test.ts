import { describe, expect, it } from "vitest";
import { measurePageSpeed, parsePageSpeed } from "./pagespeed";

const body = {
  lighthouseResult: {
    categories: { performance: { score: 0.906 } },
    audits: { "largest-contentful-paint": { numericValue: 1834.6 } },
  },
};

describe("parsePageSpeed", () => {
  it("reads the mobile score out of 100 and the largest paint in ms", () => {
    expect(parsePageSpeed(body)).toEqual({ score: 91, lcpMs: 1835 });
  });

  it("refuses a run that has no score", () => {
    expect(() => parsePageSpeed({ lighthouseResult: { categories: { performance: { score: null } }, audits: {} } })).toThrow();
  });
});

describe("measurePageSpeed", () => {
  it("asks for a mobile performance run with the key", async () => {
    const asked: string[] = [];
    const fakeFetch = (async (url: string) => {
      asked.push(url);
      return Response.json(body);
    }) as typeof fetch;

    expect(await measurePageSpeed("https://shop.example/", "key-1", fakeFetch)).toEqual({ score: 91, lcpMs: 1835 });
    const params = new URL(asked[0]!).searchParams;
    expect(Object.fromEntries(params)).toEqual({ url: "https://shop.example/", strategy: "mobile", category: "performance", key: "key-1" });
  });

  it.each([400, 500])("reads status %i as a site PageSpeed could not load", async (status) => {
    const fakeFetch = (async () => new Response("{}", { status })) as typeof fetch;

    expect(await measurePageSpeed("https://shop.example/", "key-1", fakeFetch)).toBeNull();
  });

  it.each([403, 429, 503])("throws on status %i, which says nothing about the site", async (status) => {
    const fakeFetch = (async () => new Response("{}", { status })) as typeof fetch;

    await expect(measurePageSpeed("https://shop.example/", "key-1", fakeFetch)).rejects.toThrow(`PageSpeed answered ${status}`);
  });
});
