export const FULL_UPTIME_BP = 10_000;

export interface CheckResult {
  ok: boolean;
}

// Basis points, rounded down: one failed check must never read as 100%.
export function uptimeBasisPoints(checks: readonly CheckResult[]): number | null {
  if (checks.length === 0) return null;
  const passed = checks.filter((check) => check.ok).length;
  return Math.floor((passed * FULL_UPTIME_BP) / checks.length);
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
