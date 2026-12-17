import type { CheckFailure, SiteState, SiteStatus } from "@defworker/core";

interface SiteStateColumns {
  status: SiteStatus;
  failingSince: Date | null;
  recoveringSince: Date | null;
  failureCause: CheckFailure | null;
}

export function toSiteState({ status, failingSince, recoveringSince, failureCause }: SiteStateColumns): SiteState {
  if (status === "up") return { status };
  // The table's CHECK constraints make these present for every status but up.
  if (!failingSince || !failureCause) throw new Error(`Site in status ${status} has no failure details`);
  if (status === "recovering") {
    if (!recoveringSince) throw new Error("Recovering site has no recovering_since");
    return { status, failingSince, cause: failureCause, recoveringSince };
  }
  return { status, failingSince, cause: failureCause };
}

export function fromSiteState(state: SiteState): SiteStateColumns {
  if (state.status === "up") return { status: "up", failingSince: null, recoveringSince: null, failureCause: null };
  return {
    status: state.status,
    failingSince: state.failingSince,
    recoveringSince: state.status === "recovering" ? state.recoveringSince : null,
    failureCause: state.cause,
  };
}
