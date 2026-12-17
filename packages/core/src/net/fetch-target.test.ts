import { describe, expect, it } from "vitest";
import { checkFetchTarget, type ResolveHost } from "./fetch-target";

function dns(records: Record<string, string[]>): ResolveHost & { asked: string[] } {
  const asked: string[] = [];
  const resolve = async (hostname: string) => {
    asked.push(hostname);
    const found = records[hostname];
    if (!found) throw new Error(`ENOTFOUND ${hostname}`);
    return found;
  };
  return Object.assign(resolve, { asked });
}

const publicDns = dns({ "northlane.studio": ["93.184.216.34", "2606:2800:220:1:248:1893:25c8:1946"] });

describe("checkFetchTarget", () => {
  it("returns the addresses to connect to", async () => {
    expect(await checkFetchTarget(publicDns, "https://northlane.studio/pricing")).toEqual({
      ok: true,
      addresses: ["93.184.216.34", "2606:2800:220:1:248:1893:25c8:1946"],
    });
  });

  it("allows a public IP address without asking DNS", async () => {
    const resolve = dns({});

    expect(await checkFetchTarget(resolve, "http://8.8.8.8/")).toEqual({ ok: true, addresses: ["8.8.8.8"] });
    expect(resolve.asked).toEqual([]);
  });

  it.each([
    "http://127.0.0.1/",
    "http://2130706433/",
    "http://0x7f.0.0.1/",
    "http://017700000001/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.0.0.5:8080/admin",
  ])("blocks %s, however the address is written", async (url) => {
    expect(await checkFetchTarget(dns({}), url)).toEqual({ ok: false, reason: "not_public" });
  });

  it.each(["http://localhost/", "http://LOCALHOST./", "http://app.localhost/", "http://printer.local/", "http://metadata.google.internal/", "http://nas.home.arpa/"])(
    "blocks the internal name %s without asking DNS",
    async (url) => {
      const resolve = dns({});

      expect(await checkFetchTarget(resolve, url)).toEqual({ ok: false, reason: "not_public" });
      expect(resolve.asked).toEqual([]);
    },
  );

  it("blocks a name that points inside", async () => {
    expect(await checkFetchTarget(dns({ "evil.example": ["10.0.0.1"] }), "https://evil.example/")).toEqual({ ok: false, reason: "not_public" });
  });

  it("blocks a name with one private record among public ones", async () => {
    const resolve = dns({ "mixed.example": ["93.184.216.34", "127.0.0.1"] });

    expect(await checkFetchTarget(resolve, "https://mixed.example/")).toEqual({ ok: false, reason: "not_public" });
  });

  it.each(["http://northlane.studio:22/", "https://northlane.studio:6379/", "http://northlane.studio:3000/"])("refuses the port in %s", async (url) => {
    expect(await checkFetchTarget(publicDns, url)).toEqual({ ok: false, reason: "port_not_allowed" });
  });

  it.each(["https://northlane.studio:443/", "http://northlane.studio:8080/", "https://northlane.studio:8443/"])("allows the port in %s", async (url) => {
    expect(await checkFetchTarget(publicDns, url)).toMatchObject({ ok: true });
  });

  it("reports a name that does not resolve", async () => {
    expect(await checkFetchTarget(dns({}), "https://missing.example/")).toEqual({ ok: false, reason: "unresolvable" });
    expect(await checkFetchTarget(dns({ "empty.example": [] }), "https://empty.example/")).toEqual({ ok: false, reason: "unresolvable" });
  });

  it.each(["not a url", "file:///etc/passwd", "gopher://northlane.studio/"])("refuses %j", async (url) => {
    expect(await checkFetchTarget(publicDns, url)).toEqual({ ok: false, reason: "invalid" });
  });
});
