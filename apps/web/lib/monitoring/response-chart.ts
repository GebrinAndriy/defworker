export const CHART_WIDTH = 300;
export const CHART_HEIGHT = 110;
const TOP_ROOM = 12;

// Failed checks have no response time: the line skips them instead of dropping to zero.
export function responseChartPaths(times: readonly (number | null)[]): { line: string; area: string } | null {
  const points = times.flatMap((ms, i) => (ms === null ? [] : [{ i, ms }]));
  if (points.length < 2) return null;

  const max = Math.max(...points.map((point) => point.ms));
  const step = CHART_WIDTH / Math.max(times.length - 1, 1);
  const xy = points.map(({ i, ms }) => [i * step, CHART_HEIGHT - 4 - (ms / max) * (CHART_HEIGHT - 4 - TOP_ROOM)] as const);
  const line = xy.map(([x, y], n) => `${n ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const first = xy[0]![0].toFixed(1);
  const last = xy.at(-1)![0].toFixed(1);
  return { line, area: `${line} L${last} ${CHART_HEIGHT} L${first} ${CHART_HEIGHT} Z` };
}
