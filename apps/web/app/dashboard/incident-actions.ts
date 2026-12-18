"use server";

import { createMonitoringRepository } from "@defworker/db";
import { refresh } from "next/cache";
import { requireAccount } from "@/lib/auth/current-account";
import { getDb } from "@/lib/db";
import { incidentIdSchema } from "@/lib/sites/schemas";

export async function acknowledgeIncidentAction(formData: FormData): Promise<void> {
  const account = await requireAccount();
  const incidentId = incidentIdSchema.safeParse(formData.get("incidentId"));
  if (!incidentId.success || account.agency.isDemo) return;

  await createMonitoringRepository(getDb()).acknowledge(account.agency.id, incidentId.data, account.userId, new Date());
  refresh();
}
