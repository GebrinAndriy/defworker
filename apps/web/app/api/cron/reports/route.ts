import { buildWeeklyReport, reportWeek, sendWeeklyReports } from "@defworker/core";
import { createReportDeliveryRepository, createReportRepository } from "@defworker/db";
import { sendWithResend } from "@defworker/email";
import { isCronRequest } from "@/lib/cron/cron-auth";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { reportEmail } from "@/lib/reports/report-email";
import { reportView } from "@/lib/reports/report-view";

export const maxDuration = 60;

// Runs every morning: Monday sends last week's reports, and later days retry any that failed.
export async function GET(request: Request) {
  if (!isCronRequest(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const env = getServerEnv();
  const db = getDb();
  const reports = createReportRepository(db);
  const now = new Date();

  const result = await sendWeeklyReports(
    {
      deliveries: createReportDeliveryRepository(db),
      compose: async (recipient, week) => {
        const data = await reports.find(recipient.agencyId, recipient.clientId, week);
        if (!data) return null;
        const report = buildWeeklyReport(data, week);
        return reportEmail(reportView(report, now), recipient.email, report.ownerEmail, report.statusPath ? `${env.APP_URL}${report.statusPath}` : null);
      },
      send: (message) => sendWithResend(env.RESEND_API_KEY, env.EMAIL_FROM, message),
      now: () => new Date(),
    },
    reportWeek(now),
    100,
  );
  return Response.json(result);
}
