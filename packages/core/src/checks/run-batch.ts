import { nextSiteState } from "../incidents/site-status";
import type { CheckedSite, CheckRepository } from "./check-repository";
import { CheckSkippedError, SubrequestBudget, type CheckResult } from "./http-check";

export interface CheckBatchOptions {
  batchSize: number;
  concurrency: number;
  subrequests: number;
}

export interface CheckBatchDeps {
  checks: CheckRepository;
  check: (url: string, budget: SubrequestBudget) => Promise<CheckResult>;
  now: () => Date;
}

export interface CheckBatchSummary {
  claimed: number;
  up: number;
  down: number;
  skipped: number;
  opened: number;
  resolved: number;
}

export async function runCheckBatch({ checks, check, now }: CheckBatchDeps, { batchSize, concurrency, subrequests }: CheckBatchOptions): Promise<CheckBatchSummary> {
  const due = await checks.claimDue(now(), batchSize);
  // Claiming and recording are subrequests too.
  const budget = new SubrequestBudget(subrequests - 2);
  const checked: CheckedSite[] = [];
  let skipped = 0;
  let next = 0;

  async function worker() {
    for (let site = due[next++]; site; site = due[next++]) {
      const checkedAt = now();
      try {
        const result = await check(site.url, budget);
        checked.push({ check: { ...result, siteId: site.id, checkedAt }, change: nextSiteState(site.state, result, checkedAt) });
      } catch (error) {
        if (!(error instanceof CheckSkippedError)) throw error;
        skipped += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, due.length) }, worker));
  await checks.saveBatch(checked);
  const count = (matches: (site: CheckedSite) => boolean) => checked.filter(matches).length;
  return {
    claimed: due.length,
    up: count((site) => site.check.outcome === "up"),
    down: count((site) => site.check.outcome === "down"),
    skipped,
    opened: count((site) => site.change.event?.type === "opened"),
    resolved: count((site) => site.change.event?.type === "resolved"),
  };
}
