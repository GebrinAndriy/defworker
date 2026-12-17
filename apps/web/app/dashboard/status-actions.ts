"use server";

import { publishStatusPage } from "@defworker/core";
import { createClientRepository } from "@defworker/db";
import { refresh } from "next/cache";
import { requireAccount } from "@/lib/auth/current-account";
import { randomSlugSuffix } from "@/lib/auth/slug-suffix";
import { getDb } from "@/lib/db";
import { clientIdSchema } from "@/lib/sites/schemas";

export async function publishStatusPageAction(formData: FormData): Promise<void> {
  const account = await requireAccount();
  const clientId = clientIdSchema.safeParse(formData.get("clientId"));
  if (!clientId.success || account.agency.isDemo) return;

  const clients = createClientRepository(getDb());
  const client = (await clients.listByAgency(account.agency.id)).find((candidate) => candidate.id === clientId.data);
  if (!client) return;

  await publishStatusPage({ clients, slugSuffix: randomSlugSuffix }, client);
  refresh();
}

export async function unpublishStatusPageAction(formData: FormData): Promise<void> {
  const account = await requireAccount();
  const clientId = clientIdSchema.safeParse(formData.get("clientId"));
  if (!clientId.success || account.agency.isDemo) return;

  await createClientRepository(getDb()).setStatusSlug(account.agency.id, clientId.data, null);
  refresh();
}
