import type { CheckFailure, CheckResult } from "../checks/http-check";

export const SITE_STATUSES = ["up", "suspected", "down", "recovering"] as const;
export type SiteStatus = (typeof SITE_STATUSES)[number];

// While a site is suspected or recovering it is checked again after a minute, not after its interval.
export const RECHECK_SECONDS = 60;

export type SiteState =
  | { status: "up" }
  | { status: "suspected"; failingSince: Date; cause: CheckFailure }
  | { status: "down"; failingSince: Date; cause: CheckFailure }
  | { status: "recovering"; failingSince: Date; cause: CheckFailure; recoveringSince: Date };

export type IncidentEvent = { type: "opened"; startedAt: Date; cause: CheckFailure } | { type: "resolved"; resolvedAt: Date };

export interface StatusChange {
  state: SiteState;
  event: IncidentEvent | null;
  recheckSoon: boolean;
}

function changeTo(state: SiteState, event: IncidentEvent | null = null): StatusChange {
  return { state, event, recheckSoon: state.status === "suspected" || state.status === "recovering" };
}

// Two failures in a row open an incident and two good checks in a row close it, so one bad
// answer does not wake anyone up and one lucky answer during an outage does not end it.
export function nextSiteState(current: SiteState, result: CheckResult, checkedAt: Date): StatusChange {
  if (result.outcome === "down") {
    switch (current.status) {
      case "up":
        return changeTo({ status: "suspected", failingSince: checkedAt, cause: result.failure });
      case "suspected":
        return changeTo({ status: "down", failingSince: current.failingSince, cause: current.cause }, { type: "opened", startedAt: current.failingSince, cause: current.cause });
      case "down":
        return changeTo(current);
      case "recovering":
        return changeTo({ status: "down", failingSince: current.failingSince, cause: current.cause });
    }
  }

  switch (current.status) {
    case "up":
    case "suspected":
      return changeTo({ status: "up" });
    case "down":
      return changeTo({ status: "recovering", failingSince: current.failingSince, cause: current.cause, recoveringSince: checkedAt });
    case "recovering":
      return changeTo({ status: "up" }, { type: "resolved", resolvedAt: current.recoveringSince });
  }
}
