"use server";

import { addSite, type AddSiteResult } from "@defworker/core";
import { createClientRepository, createSiteRepository } from "@defworker/db";
import { refresh } from "next/cache";
import { requireAccount } from "@/lib/auth/current-account";
import { DEMO_READ_ONLY } from "@/lib/auth/demo";
import { getDb } from "@/lib/db";
import { resolveHost } from "@/lib/net/resolve-host";
import { clientFormSchema, siteFormSchema, siteIdSchema } from "@/lib/sites/schemas";

export type ClientFormState = { status: "idle" | "saved" } | { status: "error"; message: string; name: string };
export type SiteFormState = { status: "idle" | "saved" } | { status: "error"; message: string; values: { clientId: string; url: string; name: string } };

const SITE_ERRORS: Record<Exclude<AddSiteResult, { ok: true }>["reason"], string> = {
  invalid_url: "Enter a web address like northlane.studio or https://shop.example.com",
  invalid_name: "Use a shorter name",
  limit_reached: "The free plan covers 3 sites. Remove one to add another.",
  client_not_found: "Choose one of your clients",
  url_taken: "This site is already on your list",
  not_public: "This address points to a private or local network, so we cannot check it",
  port_not_allowed: "Use the standard web ports: 80, 443, 8080 or 8443",
  unresolvable: "We could not find this domain. Check the spelling.",
};

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function addClientAction(_previous: ClientFormState, formData: FormData): Promise<ClientFormState> {
  // Every action checks the session itself: it can be called directly, not only from the page.
  const account = await requireAccount();
  const name = field(formData, "name");
  if (account.agency.isDemo) return { status: "error", message: DEMO_READ_ONLY, name };
  const parsed = clientFormSchema.safeParse({ name });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the name", name };

  await createClientRepository(getDb()).create({ agencyId: account.agency.id, name: parsed.data.name });
  refresh();
  return { status: "saved" };
}

export async function addSiteAction(_previous: SiteFormState, formData: FormData): Promise<SiteFormState> {
  const account = await requireAccount();
  const values = { clientId: field(formData, "clientId"), url: field(formData, "url"), name: field(formData, "name") };
  if (account.agency.isDemo) return { status: "error", message: DEMO_READ_ONLY, values };
  const parsed = siteFormSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the form", values };

  const result = await addSite({ sites: createSiteRepository(getDb()), resolve: resolveHost }, { agencyId: account.agency.id, ...parsed.data });
  if (!result.ok) return { status: "error", message: SITE_ERRORS[result.reason], values };
  refresh();
  return { status: "saved" };
}

export async function removeSiteAction(formData: FormData): Promise<void> {
  const account = await requireAccount();
  const siteId = siteIdSchema.safeParse(formData.get("siteId"));
  if (!siteId.success || account.agency.isDemo) return;

  await createSiteRepository(getDb()).deleteInAgency(account.agency.id, siteId.data);
  refresh();
}
