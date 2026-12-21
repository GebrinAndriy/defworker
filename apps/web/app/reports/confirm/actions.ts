"use server";

import { confirmReportEmail } from "@defworker/core";
import { createReportEmailRepository } from "@defworker/db";
import { z } from "zod";
import { hashSecretToken } from "@/lib/auth/secret-token";
import { getDb } from "@/lib/db";

export type ConfirmReportState = { status: "idle" } | { status: "invalid" } | { status: "confirmed"; agencyName: string; clientName: string; email: string };

const tokenSchema = z.string().min(1).max(200);

export async function confirmReportEmailAction(_previous: ConfirmReportState, formData: FormData): Promise<ConfirmReportState> {
  const token = tokenSchema.safeParse(formData.get("token"));
  if (!token.success) return { status: "invalid" };

  const confirmed = await confirmReportEmail({ emails: createReportEmailRepository(getDb()), hashToken: hashSecretToken }, token.data, new Date());
  return confirmed ? { status: "confirmed", ...confirmed } : { status: "invalid" };
}
