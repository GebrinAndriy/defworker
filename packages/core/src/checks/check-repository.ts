import type { CheckResult } from "./http-check";

export interface DueSite {
  id: string;
  url: string;
}

export type RecordedCheck = CheckResult & { siteId: string; checkedAt: Date };

export interface CheckRepository {
  // Moves each returned site's next check forward in the same statement, so overlapping runs never get the same site.
  claimDue(now: Date, limit: number): Promise<DueSite[]>;
  record(checks: RecordedCheck[]): Promise<void>;
}
