"use server";

import { normalizeEmail } from "@defworker/core";
import { createClientRepository } from "@defworker/db";
import { refresh } from "next/cache";
import { requireAccount } from "@/lib/auth/current-account";
import { getDb } from "@/lib/db";
import { reportEmailSchema } from "@/lib/sites/schemas";

export type ReportEmailState = { status: "idle" } | { status: "saved"; email: string } | { status: "invalid"; email: string; message: string };

export async function setReportEmailAction(_previous: ReportEmailState, formData: FormData): Promise<ReportEmailState> {
  const account = await requireAccount();
  const email = String(formData.get("email") ?? "").trim();
  const parsed = reportEmailSchema.safeParse({ clientId: formData.get("clientId"), email });
  if (!parsed.success) return { status: "invalid", email, message: parsed.error.issues[0]?.message ?? "Enter a valid email address" };
  if (account.agency.isDemo) return { status: "invalid", email, message: "The demo agency is read-only" };

  const saved = parsed.data.email === "" ? null : normalizeEmail(parsed.data.email);
  await createClientRepository(getDb()).setReportEmail(account.agency.id, parsed.data.clientId, saved);
  refresh();
  return { status: "saved", email: saved ?? "" };
}
