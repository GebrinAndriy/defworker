// Weekly, minus a few hours so a daily run that starts a little earlier than last week still picks the site up.
export const SPEED_RECHECK_HOURS = 7 * 24 - 4;
export const SPEED_HISTORY_WEEKS = 12;

export type SpeedRating = "good" | "average" | "poor";

export interface SpeedMeasurement {
  // Lighthouse performance score on mobile, 0 to 100.
  score: number;
  lcpMs: number;
}

// A site PageSpeed could not load is stored with empty figures, so it waits a week instead of being retried every day.
export interface SpeedResult {
  measuredAt: Date;
  score: number | null;
  lcpMs: number | null;
}

export interface SpeedTarget {
  siteId: string;
  url: string;
}

export interface SpeedRepository {
  // Sites with no run since `measuredBefore`, longest waiting first.
  dueForCheck(measuredBefore: Date, limit: number): Promise<SpeedTarget[]>;
  save(siteId: string, measuredAt: Date, measurement: SpeedMeasurement | null): Promise<void>;
}

// Resolves to null when PageSpeed could not load the site; throws when PageSpeed itself was unavailable.
export type MeasureSpeed = (url: string) => Promise<SpeedMeasurement | null>;

// The bands Lighthouse itself colours its score with.
export function speedRating(score: number): SpeedRating {
  if (score >= 90) return "good";
  if (score >= 50) return "average";
  return "poor";
}

export interface SpeedSummary {
  latest: SpeedResult & { score: number; lcpMs: number };
  // Points gained since the oldest successful run in the history; null with a single run.
  change: number | null;
}

// `history` is oldest first.
export function speedSummary(history: readonly SpeedResult[]): SpeedSummary | null {
  const measured = history.filter((result): result is SpeedSummary["latest"] => result.score !== null && result.lcpMs !== null);
  const latest = measured.at(-1);
  if (!latest) return null;
  return { latest, change: measured.length > 1 ? latest.score - measured[0]!.score : null };
}

interface RunDeps {
  speed: SpeedRepository;
  measure: MeasureSpeed;
  now: () => Date;
}

export interface SpeedRunSummary {
  measured: number;
  unreachable: number;
  // Not saved, so these sites are tried again on the next run.
  failed: number;
}

export async function runSpeedChecks({ speed, measure, now }: RunDeps, { limit, concurrency }: { limit: number; concurrency: number }): Promise<SpeedRunSummary> {
  const due = await speed.dueForCheck(new Date(now().getTime() - SPEED_RECHECK_HOURS * 60 * 60_000), limit);
  const summary: SpeedRunSummary = { measured: 0, unreachable: 0, failed: 0 };
  let next = 0;
  async function worker() {
    while (next < due.length) {
      const target = due[next++]!;
      let measurement: SpeedMeasurement | null;
      try {
        measurement = await measure(target.url);
      } catch (error) {
        summary.failed += 1;
        console.error(`PageSpeed run for site ${target.siteId} failed`, error);
        continue;
      }
      await speed.save(target.siteId, now(), measurement);
      summary[measurement ? "measured" : "unreachable"] += 1;
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, due.length) }, worker));
  return summary;
}
