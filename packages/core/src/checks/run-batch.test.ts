import { describe, expect, it } from "vitest";
import type { CheckedSite, CheckRepository, DueSite } from "./check-repository";
import { CheckSkippedError, type CheckResult } from "./http-check";
import { runCheckBatch } from "./run-batch";

const now = new Date("2026-12-17T12:00:00Z");
const options = { batchSize: 10, concurrency: 2, subrequests: 50 };

function fakeChecks(due: DueSite[]) {
  const saved: CheckedSite[] = [];
  const claims: { now: Date; limit: number }[] = [];
  const checks: CheckRepository = {
    claimDue: async (claimedAt, limit) => {
      claims.push({ now: claimedAt, limit });
      return due;
    },
    saveBatch: async (sites) => void saved.push(...sites),
  };
  const recorded = () => saved.map((site) => site.check);
  return { checks, recorded, saved, claims };
}

const sites = (count: number): DueSite[] => Array.from({ length: count }, (_, i) => ({ id: `s${i}`, url: `https://site${i}.example/`, state: { status: "up" } }));
const up: CheckResult = { outcome: "up", statusCode: 200, responseMs: 100 };

describe("runCheckBatch", () => {
  it("checks every claimed site and records the results together", async () => {
    const { checks, recorded, claims } = fakeChecks(sites(3));

    const summary = await runCheckBatch({ checks, check: async () => up, now: () => now }, options);

    expect(summary).toEqual({ claimed: 3, up: 3, down: 0, skipped: 0, opened: 0, resolved: 0 });
    expect(claims).toEqual([{ now, limit: 10 }]);
    expect(recorded().map((check) => check.siteId).sort()).toEqual(["s0", "s1", "s2"]);
    expect(recorded()[0]).toMatchObject({ ...up, checkedAt: now });
  });

  it("never runs more checks at once than allowed", async () => {
    const { checks } = fakeChecks(sites(7));
    let running = 0;
    let most = 0;
    const check = async () => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
      return up;
    };

    await runCheckBatch({ checks, check, now: () => now }, { ...options, concurrency: 3 });

    expect(most).toBe(3);
  });

  it("leaves skipped sites out instead of marking them down", async () => {
    const { checks, recorded } = fakeChecks(sites(3));
    const check = async (url: string) => {
      if (url.includes("site1")) throw new CheckSkippedError();
      return up;
    };

    expect(await runCheckBatch({ checks, check, now: () => now }, options)).toEqual({ claimed: 3, up: 2, down: 0, skipped: 1, opened: 0, resolved: 0 });
    expect(recorded().map((check) => check.siteId).sort()).toEqual(["s0", "s2"]);
  });

  it("shares one budget across the batch, minus the database calls", async () => {
    const { checks } = fakeChecks(sites(4));
    const taken: boolean[] = [];
    const check = async (_url: string, budget: { take: (count: number) => boolean }) => {
      taken.push(budget.take(2));
      return up;
    };

    await runCheckBatch({ checks, check, now: () => now }, { ...options, subrequests: 8 });

    expect(taken.filter(Boolean)).toHaveLength(3);
  });

  it("records nothing when no site is due", async () => {
    const { checks, recorded } = fakeChecks([]);

    expect(await runCheckBatch({ checks, check: async () => up, now: () => now }, options)).toEqual({ claimed: 0, up: 0, down: 0, skipped: 0, opened: 0, resolved: 0 });
    expect(recorded()).toEqual([]);
  });

  it("moves each site's status on and counts opened and resolved incidents", async () => {
    const failingSince = new Date("2026-12-17T11:59:00Z");
    const { checks, saved } = fakeChecks([
      { id: "suspected", url: "https://a.example/", state: { status: "suspected", failingSince, cause: "timeout" } },
      { id: "recovering", url: "https://b.example/", state: { status: "recovering", failingSince, cause: "timeout", recoveringSince: failingSince } },
    ]);
    const check = async (url: string): Promise<CheckResult> => (url.includes("a.example") ? { outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 } : up);

    const summary = await runCheckBatch({ checks, check, now: () => now }, options);

    expect(summary).toMatchObject({ opened: 1, resolved: 1 });
    expect(saved.find((site) => site.check.siteId === "suspected")?.change.state.status).toBe("down");
    expect(saved.find((site) => site.check.siteId === "recovering")?.change.state.status).toBe("up");
  });
});
