import { FREE_PLAN_CLIENT_LIMIT, FREE_PLAN_SITE_LIMIT, SPEED_HISTORY_WEEKS } from "@defworker/core";
import { createClientRepository, createMonitoringRepository, createSiteRepository, createSpeedRepository, createTelegramChatRepository } from "@defworker/db";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/lib/auth/current-account";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { siteOverview, uptimeWindowStart, type SiteOverview } from "@/lib/monitoring/site-overview";
import { Brand } from "../components/brand";
import { signOutAction } from "./actions";
import { AddSiteDialog } from "./add-site-dialog";
import { boardSites, openIncidents } from "./board";
import { ClientList } from "./client-list";
import { IncidentList } from "./incident-list";
import { PasswordForm } from "./password-form";
import { ReportLinks } from "./report-links";
import { Sidebar } from "./sidebar";
import { SiteBoard } from "./site-board";
import { StatusPages } from "./status-pages";
import { TelegramChats } from "./telegram-chats";

export const metadata: Metadata = { title: "Sites: DefWorker" };

export default async function DashboardPage() {
  const account = await requireAccount();
  const db = getDb();
  const monitoring = createMonitoringRepository(db);
  const now = new Date();
  const [clients, sites, health, incidents, telegramChats, speeds] = await Promise.all([
    createClientRepository(db).listByAgency(account.agency.id),
    createSiteRepository(db).listByAgency(account.agency.id),
    monitoring.healthByAgency(account.agency.id),
    monitoring.incidentsSince(account.agency.id, uptimeWindowStart(now)),
    createTelegramChatRepository(db).listByAgency(account.agency.id),
    createSpeedRepository(db).historyByAgency(account.agency.id, new Date(now.getTime() - SPEED_HISTORY_WEEKS * 7 * 24 * 60 * 60_000)),
  ]);
  const overviews = new Map<string, SiteOverview>(health.map((site) => [site.siteId, siteOverview(site, incidents, now)]));
  const open = openIncidents(incidents, new Set(health.filter((site) => site.status === "recovering").map((site) => site.siteId)));
  const readOnly = account.agency.isDemo;

  return (
    <div className="app">
      <Sidebar account={account} clients={clients} sites={sites} openIncidents={open.length} />

      <main id="main" className="main">
        <div className="mobile-head">
          <Brand href="/dashboard" />
          <form action={signOutAction}>
            <button className="btn btn--ghost btn--small" type="submit">
              {readOnly ? "Leave the demo" : "Sign out"}
            </button>
          </form>
        </div>

        {readOnly ? (
          <div className="demo-note" role="note">
            <p>
              <b>This is a demo agency.</b> The checks are real and run every minute. Click a site to see its response time and history.
            </p>
            <Link className="btn btn--primary btn--small" href="/sign-up">
              Watch your own sites
            </Link>
          </div>
        ) : null}

        <header className="top" id="sites">
          <h1>Sites</h1>
          {readOnly ? null : (
            <>
              <p className="top__meta">
                {sites.length} of {FREE_PLAN_SITE_LIMIT} on the free plan
              </p>
              <AddSiteDialog clients={clients} limitReached={sites.length >= FREE_PLAN_SITE_LIMIT} limit={FREE_PLAN_SITE_LIMIT} />
            </>
          )}
        </header>

        <SiteBoard sites={boardSites(clients, sites, overviews, incidents, speeds)} incidents={open} readOnly={readOnly} />

        <section className="panel" id="incidents" aria-labelledby="incidents-title">
          <header className="panel__head">
            <h2 id="incidents-title">Incidents</h2>
            <p>Last 30 days</p>
          </header>
          <IncidentList incidents={incidents} now={now} />
        </section>

        <section className="panel" id="clients" aria-labelledby="clients-title">
          <header className="panel__head">
            <h2 id="clients-title">Clients</h2>
            {readOnly ? null : (
              <p>
                {clients.length} of {FREE_PLAN_CLIENT_LIMIT} on the free plan
              </p>
            )}
          </header>
          <div className="panel__body">
            <ClientList clients={clients} sites={sites} readOnly={readOnly} />
          </div>
        </section>

        <section className="panel" id="status" aria-labelledby="status-title">
          <header className="panel__head">
            <h2 id="status-title">Status pages</h2>
            <p>One public page per client</p>
          </header>
          <div className="panel__body">
            <StatusPages agencySlug={account.agency.slug} appUrl={getServerEnv().APP_URL} clients={clients} readOnly={readOnly} />
          </div>
        </section>

        <section className="panel" id="reports" aria-labelledby="reports-title">
          <header className="panel__head">
            <h2 id="reports-title">Weekly reports</h2>
            <p>Monday to Sunday, UTC</p>
          </header>
          <div className="panel__body">
            <ReportLinks clients={clients} readOnly={readOnly} />
          </div>
        </section>

        <section className="panel" id="alerts" aria-labelledby="telegram-title">
          <header className="panel__head">
            <h2 id="telegram-title">Telegram alerts</h2>
          </header>
          <div className="panel__body">
            <TelegramChats chats={telegramChats} readOnly={readOnly} />
          </div>
        </section>

        {readOnly ? null : (
          <section className="panel" id="account" aria-labelledby="account-title">
            <header className="panel__head">
              <h2 id="account-title">Password</h2>
              <p>{account.email}</p>
            </header>
            <div className="panel__body">
              <PasswordForm />
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
