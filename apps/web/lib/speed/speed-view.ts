import { speedRating, speedSummary, type SpeedRating, type SpeedResult } from "@defworker/core";

export interface SpeedView {
  rating: SpeedRating | null;
  score: string;
  detail: string;
  // Scores of the successful runs, oldest first, for the bar chart.
  bars: number[];
}

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

function changeText(change: number | null): string | null {
  if (change === null) return null;
  if (change === 0) return "no change";
  const points = Math.abs(change) === 1 ? "1 point" : `${Math.abs(change)} points`;
  return `${change > 0 ? "up" : "down"} ${points}`;
}

// `history` is oldest first.
export function speedView(history: readonly SpeedResult[]): SpeedView {
  const summary = speedSummary(history);
  if (!summary) {
    const tried = history.length > 0;
    return { rating: null, score: "–", detail: tried ? "PageSpeed could not load the site; it tries again next week." : "Measured once a week; the first result is on its way.", bars: [] };
  }
  const { latest, change } = summary;
  const since = changeText(change);
  const first = history.find((result) => result.score !== null);
  return {
    rating: speedRating(latest.score),
    score: `${latest.score} of 100`,
    detail: [`Main content shows in ${formatSeconds(latest.lcpMs)}`, since && first ? `${since} since ${dayFormat.format(first.measuredAt)}` : `measured ${dayFormat.format(latest.measuredAt)}`].join(", ") + ".",
    bars: history.flatMap((result) => (result.score === null ? [] : [result.score])),
  };
}
