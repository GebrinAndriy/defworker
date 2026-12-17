import { FREE_PLAN_SITE_LIMIT } from "@defworker/core";
import { createClientRepository, createMonitoringRepository, createSiteRepository, createTelegramChatRepository } from "@defworker/db";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/lib/auth/current-account";
import { getDb } from "@/lib/db";
import { siteOverview, uptimeWindowStart, type SiteOverview } from "@/lib/monitoring/site-overview";
import { AddClientForm } from "./add-client-form";
import { AddSiteForm } from "./add-site-form";
import { AppHeader } from "./app-header";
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
  const downNow = health.filter((site) => site.status === "down").length;
  const readOnly = account.agency.isDemo;

  return (
    <>
      <AppHeader account={account} />
      <main className="app__main">
        {readOnly ? (
          <div className="demo-note" role="note">
            <p>
              <b>This is a demo agency.</b> The checks are real and run every few minutes, but nothing here can be changed.
            </p>
            <Link className="btn btn--primary btn--small" href="/sign-up">
              Watch your own sites
            </Link>
          </div>
        ) : null}

        <div className="app__title">
          <h1>Sites</h1>
          {readOnly ? null : (
            <p>
              {sites.length} of {FREE_PLAN_SITE_LIMIT} sites on the free plan
            </p>
          )}
        </div>

        <dl className="stats">
          <div>
            <dt>Sites watched</dt>
            <dd>{sites.length}</dd>
          </div>
          <div>
            <dt>Down now</dt>
            <dd className={downNow > 0 ? "is-down" : undefined}>{downNow}</dd>
          </div>
          <div>
            <dt>Incidents, 30 days</dt>
            <dd>{incidents.length}</dd>
          </div>
        </dl>

        <section className="panel" aria-labelledby="sites-title">
          <header className="panel__head">
            <h2 id="sites-title">Clients and sites</h2>
            <p>Uptime over the last 30 days</p>
          </header>
          <SiteList clients={clients} sites={sites} overviews={overviews} readOnly={readOnly} />
        </section>

        <section className="panel" aria-labelledby="incidents-title">
          <header className="panel__head">
            <h2 id="incidents-title">Incidents</h2>
            <p>Last 30 days</p>
          </header>
          <IncidentList incidents={incidents} now={now} />
        </section>

        <div className="grid-2">
          <section className="panel" aria-labelledby="telegram-title">
            <header className="panel__head">
              <h2 id="telegram-title">Telegram alerts</h2>
            </header>
            <div className="panel__body">
              <TelegramChats chats={telegramChats} readOnly={readOnly} />
            </div>
          </section>

          {readOnly ? null : (
            <section className="panel" aria-labelledby="add-title">
              <header className="panel__head">
                <h2 id="add-title">Add</h2>
              </header>
              <div className="panel__body">
                <AddClientForm />
                {clients.length === 0 ? null : sites.length >= FREE_PLAN_SITE_LIMIT ? (
                  <p className="muted">You use all {FREE_PLAN_SITE_LIMIT} free sites. Remove one to add another.</p>
                ) : (
                  <AddSiteForm clients={clients} />
                )}
              </div>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
