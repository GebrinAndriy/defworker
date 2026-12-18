const DAY_MS = 24 * 60 * 60_000;
export const WEEK_MS = 7 * DAY_MS;
export const REPORT_WEEKS_BACK = 12;

export interface ReportWeek {
  start: Date;
  end: Date;
}

// Weeks run Monday 00:00 to Monday 00:00 UTC; `weeksBack` 1 is the last finished week.
export function reportWeek(now: Date, weeksBack = 1): ReportWeek {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const sinceMonday = (new Date(today).getUTCDay() + 6) % 7;
  const thisMonday = today - sinceMonday * DAY_MS;
  const start = thisMonday - weeksBack * WEEK_MS;
  return { start: new Date(start), end: new Date(start + WEEK_MS) };
}

export function weekParam(week: ReportWeek): string {
  return week.start.toISOString().slice(0, 10);
}

// Accepts the Monday of a finished week within the last REPORT_WEEKS_BACK; anything else falls back to last week.
export function parseReportWeek(value: string | undefined, now: Date): ReportWeek {
  const last = reportWeek(now);
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return last;
  const start = Date.parse(`${value}T00:00:00Z`);
  const weeksBack = Math.round((last.start.getTime() - start) / WEEK_MS) + 1;
  const week = reportWeek(now, weeksBack);
  const valid = week.start.getTime() === start && weeksBack >= 1 && weeksBack <= REPORT_WEEKS_BACK;
  return valid ? week : last;
}
