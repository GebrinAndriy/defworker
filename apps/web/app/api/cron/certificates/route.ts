import { runCertificateChecks } from "@defworker/core";
import { createCertificateRepository } from "@defworker/db";
import { isCronRequest } from "@/lib/certificates/cron-auth";
import { readCertificate } from "@/lib/certificates/read-certificate";
import { getDb } from "@/lib/db";

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!isCronRequest(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const checked = await runCertificateChecks(
    { certificates: createCertificateRepository(getDb()), read: readCertificate, now: () => new Date() },
    { limit: 200, concurrency: 10 },
  );
  return Response.json({ checked });
}
