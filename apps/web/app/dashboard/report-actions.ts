"use server";

import { RATE_LIMITS, normalizeEmail, requestReportEmail } from "@defworker/core";
import { createReportEmailRepository } from "@defworker/db";
import { sendWithResend } from "@defworker/email";
import { refresh } from "next/cache";
import { requireAccount } from "@/lib/auth/current-account";
import { DEMO_READ_ONLY } from "@/lib/auth/demo";
import { rateLimitMessage } from "@/lib/auth/rate-limit";
import { generateSecretToken, hashSecretToken } from "@/lib/auth/secret-token";
import { getDb } from "@/lib/db";
import { reportEmailConfirmationMessage } from "@/lib/email/report-email-confirmation";
import { getServerEnv } from "@/lib/env";
import { reportEmailSchema } from "@/lib/sites/schemas";

export type ReportEmailState =
  | { status: "idle" }
  | { status: "saved"; email: string }
  | { status: "pending"; email: string }
  | { status: "invalid"; email: string; message: string };

export async function setReportEmailAction(_previous: ReportEmailState, formData: FormData): Promise<ReportEmailState> {
  const account = await requireAccount();
  const email = String(formData.get("email") ?? "").trim();
  const parsed = reportEmailSchema.safeParse({ clientId: formData.get("clientId"), email });
  if (!parsed.success) return { status: "invalid", email, message: parsed.error.issues[0]?.message ?? "Enter a valid email address" };
  if (account.agency.isDemo) return { status: "invalid", email, message: DEMO_READ_ONLY };

  const emails = createReportEmailRepository(getDb());
  if (parsed.data.email === "") {
    if (!(await emails.turnOff(account.agency.id, parsed.data.clientId))) return { status: "invalid", email, message: "Choose one of your clients" };
    refresh();
    return { status: "saved", email: "" };
  }

  // Each save can email a stranger, so it is limited per agency and per address.
  const address = normalizeEmail(parsed.data.email);
  const limited = await rateLimitMessage([
    { scope: "report-email-agency", value: account.agency.id, rule: RATE_LIMITS.reportEmailPerAgency },
    { scope: "report-email-address", value: address, rule: RATE_LIMITS.reportEmailPerAddress },
  ]);
  if (limited) return { status: "invalid", email, message: limited };

  const request = await requestReportEmail({ emails, generateToken: generateSecretToken, hashToken: hashSecretToken }, { agencyId: account.agency.id, clientId: parsed.data.clientId, email: address }, new Date());
  if (request.kind === "not_found") return { status: "invalid", email, message: "Choose one of your clients" };
  if (request.kind === "unchanged") return { status: "saved", email: address };

  const env = getServerEnv();
  try {
    await sendWithResend(env.RESEND_API_KEY, env.EMAIL_FROM, reportEmailConfirmationMessage(request, account.agency.name, env.APP_URL));
  } catch (error) {
    console.error("Report email confirmation was not sent", error);
    return { status: "invalid", email, message: "We could not send the confirmation email. Try again in a minute." };
  }
  refresh();
  return { status: "pending", email: address };
}
