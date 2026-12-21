"use server";

import { FREE_PLAN_CLIENT_LIMIT, RATE_LIMITS, addSite, type AddSiteResult } from "@defworker/core";
import { createSiteRepository } from "@defworker/db";
import { refresh } from "next/cache";
import { requireAccount } from "@/lib/auth/current-account";
import { DEMO_READ_ONLY } from "@/lib/auth/demo";
import { rateLimitMessage } from "@/lib/auth/rate-limit";
import { getDb } from "@/lib/db";
import { resolveHost } from "@/lib/net/resolve-host";
import { siteFormSchema, siteIdSchema } from "@/lib/sites/schemas";

// `saved` counts up, so the dialog can tell one successful add from the next.
export type SiteFormState = { status: "idle" } | { status: "saved"; count: number } | { status: "error"; message: string };

const SITE_ERRORS: Record<Exclude<AddSiteResult, { ok: true }>["reason"], string> = {
  invalid_url: "Enter a web address like northlane.studio or https://shop.example.com",
  invalid_name: "Use a shorter name",
  limit_reached: "The free plan covers 3 sites. Remove one to add another.",
  client_limit_reached: `The free plan covers ${FREE_PLAN_CLIENT_LIMIT} clients. Pick one of them, or delete one under Clients.`,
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

export async function addSiteAction(previous: SiteFormState, formData: FormData): Promise<SiteFormState> {
  // Every action checks the session itself: it can be called directly, not only from the page.
  const account = await requireAccount();
  const values = { clientId: field(formData, "clientId"), newClientName: field(formData, "newClientName"), url: field(formData, "url"), name: field(formData, "name") };
  if (account.agency.isDemo) return { status: "error", message: DEMO_READ_ONLY };
  const parsed = siteFormSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the form" };
  // Every add looks the domain up in DNS, so a script must not loop it.
  const limited = await rateLimitMessage([{ scope: "add-site-agency", value: account.agency.id, rule: RATE_LIMITS.addSitePerAgency }]);
  if (limited) return { status: "error", message: limited };

  const result = await addSite({ sites: createSiteRepository(getDb()), resolve: resolveHost }, { agencyId: account.agency.id, ...parsed.data });
  if (!result.ok) return { status: "error", message: SITE_ERRORS[result.reason] };
  refresh();
  return { status: "saved", count: previous.status === "saved" ? previous.count + 1 : 1 };
}

export async function removeSiteAction(formData: FormData): Promise<void> {
  const account = await requireAccount();
  const siteId = siteIdSchema.safeParse(formData.get("siteId"));
  if (!siteId.success || account.agency.isDemo) return;

  await createSiteRepository(getDb()).deleteInAgency(account.agency.id, siteId.data);
  refresh();
}
