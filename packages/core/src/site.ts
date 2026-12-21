import { checkFetchTarget, type ResolveHost } from "./net/fetch-target";
import { normalizeSiteUrl } from "./site-url";

export const FREE_PLAN_SITE_LIMIT = 3;
export const FREE_PLAN_CLIENT_LIMIT = 3;
export const DEFAULT_CHECK_INTERVAL_SECONDS = 300;
export const MAX_NAME_LENGTH = 80;

export interface Client {
  id: string;
  agencyId: string;
  name: string;
  // Set while the client's public status page is on.
  statusSlug: string | null;
  reportEmail: string | null;
  // An address the agency entered that its owner has not confirmed yet.
  pendingReportEmail: string | null;
}

export interface Site {
  id: string;
  agencyId: string;
  clientId: string;
  name: string;
  url: string;
  checkIntervalSeconds: number;
}

export type NewSite = Omit<Site, "id">;

export type CreateSiteResult = { ok: true; site: Site } | { ok: false; reason: "limit_reached" | "client_limit_reached" | "client_not_found" | "url_taken" };

export interface ClientRepository {
  create(client: Pick<Client, "agencyId" | "name">): Promise<Client>;
  listByAgency(agencyId: string): Promise<Client[]>;
  setStatusSlug(agencyId: string, clientId: string, slug: string | null): Promise<"ok" | "not_found" | "taken">;
  // Its sites, their history, the status page and report settings go with it.
  deleteInAgency(agencyId: string, clientId: string): Promise<boolean>;
}

export interface SiteRepository {
  // Checks the client, the limit and the URL and inserts in one transaction, so two parallel adds cannot pass the limit.
  createWithinLimit(site: NewSite, limit: number): Promise<CreateSiteResult>;
  // The same, creating the client in that transaction, so a refused site leaves no empty client behind.
  createWithNewClient(site: Omit<NewSite, "clientId">, clientName: string, limit: number, clientLimit: number): Promise<CreateSiteResult>;
  listByAgency(agencyId: string): Promise<Site[]>;
  // Scoped by agency, so an id from another agency deletes nothing.
  deleteInAgency(agencyId: string, siteId: string): Promise<boolean>;
}

export type SiteClient = { id: string } | { newName: string };

export interface AddSiteInput {
  agencyId: string;
  client: SiteClient;
  url: string;
  name?: string;
}

export type AddSiteResult = CreateSiteResult | { ok: false; reason: "invalid_url" | "invalid_name" | "not_public" | "port_not_allowed" | "unresolvable" };

interface AddSiteDeps {
  sites: Pick<SiteRepository, "createWithinLimit" | "createWithNewClient">;
  resolve: ResolveHost;
}

export async function addSite(
  { sites, resolve }: AddSiteDeps,
  input: AddSiteInput,
  limit = FREE_PLAN_SITE_LIMIT,
  clientLimit = FREE_PLAN_CLIENT_LIMIT,
): Promise<AddSiteResult> {
  const url = normalizeSiteUrl(input.url);
  if (!url.ok) return { ok: false, reason: "invalid_url" };

  // Refused early so the form can explain; the checker runs the same check before every request.
  const target = await checkFetchTarget(resolve, url.url);
  if (!target.ok) return { ok: false, reason: target.reason === "invalid" ? "invalid_url" : target.reason };

  const name = input.name?.trim() || url.hostname;
  if (name.length > MAX_NAME_LENGTH) return { ok: false, reason: "invalid_name" };

  const site = { agencyId: input.agencyId, name, url: url.url, checkIntervalSeconds: DEFAULT_CHECK_INTERVAL_SECONDS };
  if ("newName" in input.client) return sites.createWithNewClient(site, input.client.newName, limit, clientLimit);
  return sites.createWithinLimit({ ...site, clientId: input.client.id }, limit);
}
