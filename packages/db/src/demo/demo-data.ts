import type { CheckFailure } from "@defworker/core";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const DEMO_AGENCY = { name: "Brightline Studio", slug: "demo" };
// A reserved domain: nobody can receive mail there, and the password hash matches no password.
export const DEMO_USER = { email: "demo@example.com", passwordHash: "!demo-account-has-no-password" };

interface DemoSite {
  name: string;
  url: string;
  // Confirmed outages in the past, as [days ago, minutes down], so uptime has a history from the start.
  pastOutages: [number, number, CheckFailure][];
}

// Real public addresses, so the checker keeps the demo live. httpbin answers 200 or 503 at random,
// which makes the third site fail now and then and shows incidents opening and closing.
export const DEMO_CLIENTS: { name: string; statusSlug: string; sites: DemoSite[] }[] = [
  {
    name: "Harbour & Co",
    statusSlug: "harbour-and-co",
    sites: [
      { name: "Main site", url: "https://example.com/", pastOutages: [[23, 14, "timeout"], [6, 3, "connection"]] },
      { name: "Docs", url: "https://example.org/", pastOutages: [[12, 41, "http_status"]] },
    ],
  },
  {
    name: "Maple Dental",
    statusSlug: "maple-dental",
    sites: [{ name: "Booking", url: "https://httpbin.org/status/200,503", pastOutages: [[17, 95, "http_status"], [3, 22, "timeout"]] }],
  },
];

export function pastIncident(now: Date, [daysAgo, minutes, cause]: [number, number, CheckFailure]) {
  const startedAt = new Date(now.getTime() - daysAgo * DAY);
  return { startedAt, resolvedAt: new Date(startedAt.getTime() + minutes * MINUTE), cause };
}

export const DEMO_HISTORY_DAYS = 30;
// Every minute, so a visitor sees the check strip fill up and move while they look.
export const DEMO_CHECK_INTERVAL_SECONDS = 60;
export const demoSitesCreatedAt = (now: Date) => new Date(now.getTime() - DEMO_HISTORY_DAYS * DAY);
