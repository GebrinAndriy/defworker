import { runRetention } from "@defworker/core";
import { createRetentionRepository } from "@defworker/db";
import { isCronRequest } from "@/lib/cron/cron-auth";
import { getDb } from "@/lib/db";

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!isCronRequest(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const deleted = await runRetention(createRetentionRepository(getDb()), new Date());
  return Response.json({ deleted });
}
