export const FULL_UPTIME_BP = 10_000;

export interface Outage {
  startedAt: Date;
  resolvedAt: Date | null;
}

// Share of the window not covered by confirmed outages, in basis points and rounded down,
// so a minute of downtime never reads as 100%. A failed check that was not confirmed costs nothing.
export function uptimeBasisPoints(outages: readonly Outage[], from: Date, to: Date): number | null {
  const window = to.getTime() - from.getTime();
  if (window <= 0) return null;

  let down = 0;
  for (const outage of outages) {
    const start = Math.max(outage.startedAt.getTime(), from.getTime());
    const end = Math.min(outage.resolvedAt?.getTime() ?? to.getTime(), to.getTime());
    if (end > start) down += end - start;
  }
  return Math.floor((Math.max(window - down, 0) * FULL_UPTIME_BP) / window);
}

export function formatUptime(basisPoints: number): string {
  if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > FULL_UPTIME_BP) {
    throw new RangeError(`Uptime must be an integer from 0 to ${FULL_UPTIME_BP}, got ${basisPoints}`);
  }
  if (basisPoints === FULL_UPTIME_BP) return "100%";
  const whole = Math.floor(basisPoints / 100);
  const fraction = String(basisPoints % 100).padStart(2, "0");
  return `${whole}.${fraction}%`;
}
