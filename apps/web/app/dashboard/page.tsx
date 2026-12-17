import { FREE_PLAN_SITE_LIMIT } from "@defworker/core";
import { createClientRepository, createMonitoringRepository, createSiteRepository, createTelegramChatRepository } from "@defworker/db";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/lib/auth/current-account";
import { getDb } from "@/lib/db";
import { siteOverview, uptimeWindowStart, type SiteOverview } from "@/lib/monitoring/site-overview";
import { signOutAction } from "./actions";
import { AddClientForm } from "./add-client-form";
import { AddSiteForm } from "./add-site-form";
import { IncidentList } from "./incident-list";
import { SiteList } from "./site-list";
import { TelegramChats } from "./telegram-chats";

export const metadata: Metadata = { title: "Dashboard: DefWorker" };

export default async function DashboardPage() {
  const account = await requireAccount();
  const db = getDb();
  const monitoring = createMonitoringRepository(db);
  const now = new Date();
  const [clients, sites, health, incidents, telegramChats] = await Promise.all([
    createClientRepository(db).listByAgency(account.agency.id),
    createSiteRepository(db).listByAgency(account.agency.id),
    monitoring.healthByAgency(account.agency.id),
    monitoring.incidentsSince(account.agency.id, uptimeWindowStart(now)),
    createTelegramChatRepository(db).listByAgency(account.agency.id),
  ]);
  const overviews = new Map<string, SiteOverview>(health.map((site) => [site.siteId, siteOverview(site, incidents, now)]));
  const atLimit = sites.length >= FREE_PLAN_SITE_LIMIT;

  return (
    <main>
      <header>
        <h1>{account.agency.name}</h1>
        {account.agency.isDemo ? (
          <p role="note">
            You are looking at a demo agency with real checks running every few minutes. It is read-only: <Link href="/sign-up">create an account</Link> to watch your own sites.
          </p>
        ) : (
          <p>Signed in as {account.email}</p>
        )}
        <form action={signOutAction}>
          <button type="submit">Sign out</button>
        </form>
      </header>

      <section aria-labelledby="sites-title">
        <h2 id="sites-title">Clients and sites</h2>
        {account.agency.isDemo ? null : (
          <p>
            {sites.length} of {FREE_PLAN_SITE_LIMIT} sites on the free plan
          </p>
        )}
        <SiteList clients={clients} sites={sites} overviews={overviews} readOnly={account.agency.isDemo} />
      </section>

      <section aria-labelledby="incidents-title">
        <h2 id="incidents-title">Incidents</h2>
        <IncidentList incidents={incidents} now={now} />
      </section>

      <section aria-labelledby="telegram-title">
        <h2 id="telegram-title">Telegram alerts</h2>
        <TelegramChats chats={telegramChats} readOnly={account.agency.isDemo} />
      </section>

      {account.agency.isDemo ? null : (
        <section aria-label="Add">
          <AddClientForm />
          {clients.length === 0 ? null : atLimit ? <p>You use all {FREE_PLAN_SITE_LIMIT} free sites. Remove one to add another.</p> : <AddSiteForm clients={clients} />}
        </section>
      )}
    </main>
  );
}
