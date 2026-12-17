import { describe, expect, it } from "vitest";
import type { CheckResult } from "../checks/http-check";
import { nextSiteState, type SiteState } from "./site-status";

const ok: CheckResult = { outcome: "up", statusCode: 200, responseMs: 120 };
const timeout: CheckResult = { outcome: "down", failure: "timeout", statusCode: null, responseMs: 10_000 };
const error500: CheckResult = { outcome: "down", failure: "http_status", statusCode: 500, responseMs: 90 };

const at = (minute: number) => new Date(Date.UTC(2026, 11, 17, 12, minute));

function run(start: SiteState, steps: CheckResult[]) {
  let state = start;
  return steps.map((result, minute) => {
    const change = nextSiteState(state, result, at(minute));
    state = change.state;
    return change;
  });
}

describe("nextSiteState", () => {
  it("stays up while checks pass, at the normal interval", () => {
    expect(nextSiteState({ status: "up" }, ok, at(0))).toEqual({ state: { status: "up" }, event: null, recheckSoon: false });
  });

  it("suspects a site after one failure and checks it again soon, without an incident", () => {
    expect(nextSiteState({ status: "up" }, timeout, at(0))).toEqual({
      state: { status: "suspected", failingSince: at(0), cause: "timeout" },
      event: null,
      recheckSoon: true,
    });
  });

  it("drops the suspicion when the next check passes", () => {
    const [, second] = run({ status: "up" }, [timeout, ok]);

    expect(second).toEqual({ state: { status: "up" }, event: null, recheckSoon: false });
  });

  it("opens an incident on the second failure, dated from the first", () => {
    const [, second] = run({ status: "up" }, [timeout, error500]);

    expect(second).toEqual({
      state: { status: "down", failingSince: at(0), cause: "timeout" },
      event: { type: "opened", startedAt: at(0), cause: "timeout" },
      recheckSoon: false,
    });
  });

  it("opens one incident for a long outage", () => {
    const changes = run({ status: "up" }, [timeout, timeout, timeout, timeout]);

    expect(changes.filter((change) => change.event?.type === "opened")).toHaveLength(1);
    expect(changes.at(-1)?.state.status).toBe("down");
  });

  it("closes the incident after two good checks, dated from the first", () => {
    const changes = run({ status: "up" }, [timeout, timeout, ok, ok]);

    expect(changes[2]).toMatchObject({ state: { status: "recovering", recoveringSince: at(2) }, event: null, recheckSoon: true });
    expect(changes[3]).toEqual({ state: { status: "up" }, event: { type: "resolved", resolvedAt: at(2) }, recheckSoon: false });
  });

  it("keeps the same incident when a recovering site fails again", () => {
    const changes = run({ status: "up" }, [timeout, timeout, ok, error500, ok, ok]);

    expect(changes[3]).toEqual({ state: { status: "down", failingSince: at(0), cause: "timeout" }, event: null, recheckSoon: false });
    expect(changes.map((change) => change.event?.type ?? null)).toEqual([null, "opened", null, null, null, "resolved"]);
    expect(changes[5]?.event).toEqual({ type: "resolved", resolvedAt: at(4) });
  });
});
