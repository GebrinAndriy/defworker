import type { SpeedMeasurement } from "@defworker/core";
import { z } from "zod";

const PAGESPEED_URL = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
// A run usually takes 10 to 30 seconds; the cron must finish within its 60.
const PAGESPEED_TIMEOUT_MS = 45_000;

const responseSchema = z.object({
  lighthouseResult: z.object({
    categories: z.object({ performance: z.object({ score: z.number().min(0).max(1) }) }),
    audits: z.object({ "largest-contentful-paint": z.object({ numericValue: z.number().nonnegative() }) }),
  }),
});

export function parsePageSpeed(body: unknown): SpeedMeasurement {
  const { lighthouseResult } = responseSchema.parse(body);
  return {
    score: Math.round(lighthouseResult.categories.performance.score * 100),
    lcpMs: Math.round(lighthouseResult.audits["largest-contentful-paint"].numericValue),
  };
}

export function pageSpeedUrl(siteUrl: string, apiKey: string): string {
  const params = new URLSearchParams({ url: siteUrl, strategy: "mobile", category: "performance", key: apiKey });
  return `${PAGESPEED_URL}?${params}`;
}

// PageSpeed answers 400 or 500 when Lighthouse could not load the site; quota, auth and timeouts throw instead.
const SITE_FAILED_STATUSES = new Set([400, 500]);

export async function measurePageSpeed(siteUrl: string, apiKey: string, fetchImpl: typeof fetch = fetch): Promise<SpeedMeasurement | null> {
  const response = await fetchImpl(pageSpeedUrl(siteUrl, apiKey), { signal: AbortSignal.timeout(PAGESPEED_TIMEOUT_MS) });
  if (SITE_FAILED_STATUSES.has(response.status)) return null;
  if (!response.ok) throw new Error(`PageSpeed answered ${response.status}`);
  return parsePageSpeed(await response.json());
}
