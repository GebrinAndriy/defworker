import { RequestTimeoutError } from "@defworker/core";
import { describe, expect, it } from "vitest";
import { createRequest } from "./http-request";

describe("createRequest", () => {
  it("asks fetch not to follow redirects and reads the location", async () => {
    let init: RequestInit | undefined;
    const fakeFetch = (async (_url: string, options: RequestInit) => {
      init = options;
      return new Response("moved", { status: 301, headers: { location: "https://northlane.studio/en/" } });
    }) as typeof fetch;

    expect(await createRequest(fakeFetch)("https://northlane.studio/")).toEqual({ status: 301, location: "https://northlane.studio/en/" });
    expect(init?.redirect).toBe("manual");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("turns an expired timeout into a timeout error", async () => {
    const slowFetch = ((_url: string, options: RequestInit) =>
      new Promise((_resolve, reject) => options.signal?.addEventListener("abort", () => reject(options.signal?.reason)))) as typeof fetch;

    await expect(createRequest(slowFetch, 10)("https://slow.example/")).rejects.toThrow(RequestTimeoutError);
  });

  it("passes other failures on as they are", async () => {
    const failingFetch = (async () => {
      throw new TypeError("Network connection lost");
    }) as typeof fetch;

    await expect(createRequest(failingFetch)("https://down.example/")).rejects.toThrow("Network connection lost");
  });
});
