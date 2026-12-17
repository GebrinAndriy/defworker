import { describe, expect, it } from "vitest";
import { createResolveHost } from "./resolve-host";

const notFound = () => Promise.reject(new Error("ENOTFOUND"));
const noRecords = () => Promise.reject(new Error("ENODATA"));

describe("createResolveHost", () => {
  it("returns IPv4 and IPv6 addresses together", async () => {
    const resolve = createResolveHost({ resolve4: async () => ["93.184.216.34"], resolve6: async () => ["2606:2800:220:1::1"] });

    expect(await resolve("northlane.studio")).toEqual(["93.184.216.34", "2606:2800:220:1::1"]);
  });

  it("works for a name with only one family", async () => {
    const resolve = createResolveHost({ resolve4: async () => ["93.184.216.34"], resolve6: noRecords });

    expect(await resolve("northlane.studio")).toEqual(["93.184.216.34"]);
  });

  it("fails when neither family resolves", async () => {
    const resolve = createResolveHost({ resolve4: notFound, resolve6: notFound });

    await expect(resolve("missing.example")).rejects.toThrow("ENOTFOUND");
  });
});
