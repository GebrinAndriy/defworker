import { toSlug, withSlugSuffix } from "./agency-slug";
import type { SiteStatus } from "./incidents/site-status";
import type { Client, ClientRepository } from "./site";
import type { Outage } from "./uptime";

export const STATUS_PAGE_DAYS = 90;
const DAY_MS = 24 * 60 * 60_000;
const LONG_OUTAGE_MS = 60 * 60_000;

// "short" is under an hour of confirmed downtime that day, "long" an hour or more.
export type DayMark = "none" | "up" | "short" | "long";

export function toStatusSlug(clientName: string): string {
  return toSlug(clientName, "client");
}

// One mark per UTC day, oldest first and today last. Days before the site was added are "none".
export function dayMarks(outages: readonly Outage[], monitoredSince: Date, now: Date, days = STATUS_PAGE_DAYS): DayMark[] {
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: days }, (_, i) => {
    const start = todayStart - (days - 1 - i) * DAY_MS;
    const end = Math.min(start + DAY_MS, now.getTime());
    if (end <= monitoredSince.getTime()) return "none";

    let down = 0;
    for (const outage of outages) {
      const from = Math.max(outage.startedAt.getTime(), start);
      const to = Math.min(outage.resolvedAt?.getTime() ?? now.getTime(), end);
      if (to > from) down += to - from;
    }
    return down === 0 ? "up" : down < LONG_OUTAGE_MS ? "short" : "long";
  });
}

// The public page shows only confirmed outages: a site being checked again still counts as up.
export function sitesDown(statuses: readonly SiteStatus[]): number {
  return statuses.filter((status) => status === "down").length;
}

interface PublishDeps {
  clients: Pick<ClientRepository, "setStatusSlug">;
  slugSuffix: () => string;
}

export async function publishStatusPage({ clients, slugSuffix }: PublishDeps, client: Client): Promise<{ ok: true; slug: string } | { ok: false }> {
  if (client.statusSlug) return { ok: true, slug: client.statusSlug };

  const slug = toStatusSlug(client.name);
  // Two clients of one agency can share a name, so the second one gets a random ending.
  for (const candidate of [slug, withSlugSuffix(slug, slugSuffix())]) {
    const result = await clients.setStatusSlug(client.agencyId, client.id, candidate);
    if (result === "ok") return { ok: true, slug: candidate };
    if (result === "not_found") return { ok: false };
  }
  return { ok: false };
}
