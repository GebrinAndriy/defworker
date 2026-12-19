import { runSpeedChecks } from "@defworker/core";
import { createSpeedRepository } from "@defworker/db";
import { isCronRequest } from "@/lib/cron/cron-auth";
import { getDb } from "@/lib/db";
import { measurePageSpeed } from "@/lib/speed/pagespeed";

export const maxDuration = 60;

// One round of parallel runs fits in the time limit; sites past the limit get their turn on a later day.
export async function GET(request: Request) {
  if (!isCronRequest(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Google's anonymous quota is shared by everyone and nearly always used up, so without a key nothing runs.
  const apiKey = process.env.PAGESPEED_API_KEY;
  if (!apiKey) return Response.json({ skipped: "PAGESPEED_API_KEY is not set" });
  const result = await runSpeedChecks(
    { speed: createSpeedRepository(getDb()), measure: (url) => measurePageSpeed(url, apiKey), now: () => new Date() },
    { limit: 10, concurrency: 10 },
  );
  return Response.json(result);
}
