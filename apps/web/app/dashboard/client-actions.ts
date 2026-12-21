"use server";

import { createClientRepository } from "@defworker/db";
import { refresh } from "next/cache";
import { requireAccount } from "@/lib/auth/current-account";
import { getDb } from "@/lib/db";
import { clientIdSchema } from "@/lib/sites/schemas";

export async function deleteClientAction(formData: FormData): Promise<void> {
  const account = await requireAccount();
  const clientId = clientIdSchema.safeParse(formData.get("clientId"));
  if (!clientId.success || account.agency.isDemo) return;

  await createClientRepository(getDb()).deleteInAgency(account.agency.id, clientId.data);
  refresh();
}
