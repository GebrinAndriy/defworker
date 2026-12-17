import type { SiteState, StatusChange } from "../incidents/site-status";
import type { CheckResult } from "./http-check";

export interface DueSite {
  id: string;
  url: string;
  state: SiteState;
}

export type RecordedCheck = CheckResult & { siteId: string; checkedAt: Date };

export interface CheckedSite {
  check: RecordedCheck;
  change: StatusChange;
}

export interface CheckRepository {
  // Moves each returned site's next check forward in the same statement, so overlapping runs never get the same site.
  claimDue(now: Date, limit: number): Promise<DueSite[]>;
  // Saves results, statuses and incidents together: all of them or none.
  saveBatch(sites: CheckedSite[]): Promise<void>;
}
