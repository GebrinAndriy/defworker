import type { CheckRepository, RecordedCheck } from "./check-repository";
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
}

export async function runCheckBatch({ checks, check, now }: CheckBatchDeps, { batchSize, concurrency, subrequests }: CheckBatchOptions): Promise<CheckBatchSummary> {
  const due = await checks.claimDue(now(), batchSize);
  // Claiming and recording are subrequests too.
  const budget = new SubrequestBudget(subrequests - 2);
  const results: RecordedCheck[] = [];
  let skipped = 0;
  let next = 0;

  async function worker() {
    for (let site = due[next++]; site; site = due[next++]) {
      const checkedAt = now();
      try {
        results.push({ ...(await check(site.url, budget)), siteId: site.id, checkedAt });
      } catch (error) {
        if (!(error instanceof CheckSkippedError)) throw error;
        skipped += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, due.length) }, worker));
  await checks.record(results);
  return { claimed: due.length, up: results.filter((result) => result.outcome === "up").length, down: results.filter((result) => result.outcome === "down").length, skipped };
}
