import { describe, expect, it } from "vitest";
import { CheckSkippedError, RequestTimeoutError, runHttpCheck, SubrequestBudget, type HttpCheckDeps, type HttpResponse } from "./http-check";

const PUBLIC = ["93.184.216.34"];

function deps(responses: Record<string, HttpResponse | Error>, records: Record<string, string[]> = {}) {
  let time = 1_000;
  const requested: { url: string; addresses: string[] }[] = [];
  const checkDeps: HttpCheckDeps = {
    resolve: async (hostname) => records[hostname] ?? PUBLIC,
    request: async (url, addresses) => {
      requested.push({ url, addresses });
      time += 120;
      const response = responses[url];
      if (!response) throw new Error(`No response for ${url}`);
      if (response instanceof Error) throw response;
      return response;
    },
    clock: () => time,
  };
  return { checkDeps, requested };
}

const ok = (status = 200): HttpResponse => ({ status, location: null });
const redirect = (location: string, status = 301): HttpResponse => ({ status, location });

describe("runHttpCheck", () => {
  it("reports an answering site as up with its response time", async () => {
    const { checkDeps, requested } = deps({ "https://northlane.studio/": ok() });

    expect(await runHttpCheck(checkDeps, "https://northlane.studio/")).toEqual({ outcome: "up", statusCode: 200, responseMs: 120 });
    expect(requested).toEqual([{ url: "https://northlane.studio/", addresses: PUBLIC }]);
  });

  it("follows redirects and times the whole chain", async () => {
    const { checkDeps } = deps({
      "http://northlane.studio/": redirect("https://northlane.studio/"),
      "https://northlane.studio/": redirect("/en/", 302),
      "https://northlane.studio/en/": ok(),
    });

    expect(await runHttpCheck(checkDeps, "http://northlane.studio/")).toEqual({ outcome: "up", statusCode: 200, responseMs: 360 });
  });

  it("stops a redirect that leads into a private network", async () => {
    const { checkDeps, requested } = deps(
      { "https://northlane.studio/": redirect("http://internal.northlane.studio/admin") },
      { "internal.northlane.studio": ["10.0.0.7"] },
    );

    expect(await runHttpCheck(checkDeps, "https://northlane.studio/")).toMatchObject({ outcome: "down", failure: "not_public" });
    expect(requested.map((request) => request.url)).toEqual(["https://northlane.studio/"]);
  });

  it("stops a redirect to a cloud metadata address", async () => {
    const { checkDeps } = deps({ "https://northlane.studio/": redirect("http://169.254.169.254/latest/meta-data/") });

    expect(await runHttpCheck(checkDeps, "https://northlane.studio/")).toMatchObject({ outcome: "down", failure: "not_public" });
  });

  it("gives up after too many redirects", async () => {
    const { checkDeps, requested } = deps({ "https://loop.example/": redirect("https://loop.example/") });

    expect(await runHttpCheck(checkDeps, "https://loop.example/")).toMatchObject({ outcome: "down", failure: "too_many_redirects" });
    expect(requested).toHaveLength(6);
  });

  it.each([404, 500, 503])("reports status %i as down", async (status) => {
    const { checkDeps } = deps({ "https://northlane.studio/": ok(status) });

    expect(await runHttpCheck(checkDeps, "https://northlane.studio/")).toEqual({ outcome: "down", failure: "http_status", statusCode: status, responseMs: 120 });
  });

  it("treats a redirect status without a location as an answer", async () => {
    const { checkDeps } = deps({ "https://northlane.studio/": { status: 304, location: null } });

    expect(await runHttpCheck(checkDeps, "https://northlane.studio/")).toMatchObject({ outcome: "up", statusCode: 304 });
  });

  it("tells a timeout from a refused connection", async () => {
    const timeout = deps({ "https://slow.example/": new RequestTimeoutError() });
    const refused = deps({ "https://down.example/": new Error("ECONNREFUSED") });

    expect(await runHttpCheck(timeout.checkDeps, "https://slow.example/")).toMatchObject({ outcome: "down", failure: "timeout", statusCode: null });
    expect(await runHttpCheck(refused.checkDeps, "https://down.example/")).toMatchObject({ outcome: "down", failure: "connection" });
  });

  it("reports a name that no longer resolves", async () => {
    const { checkDeps, requested } = deps({});
    checkDeps.resolve = async () => [];

    expect(await runHttpCheck(checkDeps, "https://gone.example/")).toMatchObject({ outcome: "down", failure: "unresolvable" });
    expect(requested).toEqual([]);
  });

  it("spends three subrequests per hop and stops when none are left", async () => {
    const { checkDeps, requested } = deps({
      "http://northlane.studio/": redirect("https://northlane.studio/"),
      "https://northlane.studio/": ok(),
    });

    await expect(runHttpCheck({ ...checkDeps, budget: new SubrequestBudget(5) }, "http://northlane.studio/")).rejects.toThrow(CheckSkippedError);
    expect(requested).toHaveLength(1);
    expect(await runHttpCheck({ ...checkDeps, budget: new SubrequestBudget(6) }, "http://northlane.studio/")).toMatchObject({ outcome: "up" });
  });
});
