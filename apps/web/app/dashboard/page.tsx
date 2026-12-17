import { FREE_PLAN_SITE_LIMIT } from "@defworker/core";
import { createClientRepository, createSiteRepository } from "@defworker/db";
import type { Metadata } from "next";
import { requireAccount } from "@/lib/auth/current-account";
import { getDb } from "@/lib/db";
import { signOutAction } from "./actions";
import { AddClientForm } from "./add-client-form";
import { AddSiteForm } from "./add-site-form";
import { SiteList } from "./site-list";

export const metadata: Metadata = { title: "Dashboard: DefWorker" };

export default async function DashboardPage() {
  const account = await requireAccount();
  const db = getDb();
  const [clients, sites] = await Promise.all([createClientRepository(db).listByAgency(account.agency.id), createSiteRepository(db).listByAgency(account.agency.id)]);
  const atLimit = sites.length >= FREE_PLAN_SITE_LIMIT;

  return (
    <main>
      <header>
        <h1>{account.agency.name}</h1>
        <p>Signed in as {account.email}</p>
        <form action={signOutAction}>
          <button type="submit">Sign out</button>
        </form>
      </header>

      <section aria-labelledby="sites-title">
        <h2 id="sites-title">Clients and sites</h2>
        <p>
          {sites.length} of {FREE_PLAN_SITE_LIMIT} sites on the free plan
        </p>
        <SiteList clients={clients} sites={sites} />
      </section>

      <section aria-label="Add">
        <AddClientForm />
        {clients.length === 0 ? null : atLimit ? <p>You use all {FREE_PLAN_SITE_LIMIT} free sites. Remove one to add another.</p> : <AddSiteForm clients={clients} />}
      </section>
    </main>
  );
}
