import { buildWeeklyReport, parseReportWeek } from "@defworker/core";
import { createReportRepository } from "@defworker/db";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { Brand } from "@/app/components/brand";
import { requireAccount } from "@/lib/auth/current-account";
import { getDb } from "@/lib/db";
import { reportView } from "@/lib/reports/report-view";
import { PrintButton } from "./print-button";

type Params = Promise<{ clientId: string }>;
type SearchParams = Promise<{ week?: string | string[] }>;

const clientIdSchema = z.uuid();

const loadReport = cache(async (clientId: string, week: string | undefined) => {
  const account = await requireAccount();
  const id = clientIdSchema.safeParse(clientId);
  if (!id.success) return null;

  const now = new Date();
  const reportWeek = parseReportWeek(week, now);
  const data = await createReportRepository(getDb()).find(account.agency.id, id.data, reportWeek);
  return data && reportView(buildWeeklyReport(data, reportWeek), now);
});

const weekOf = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SearchParams }): Promise<Metadata> {
  const [{ clientId }, { week }] = await Promise.all([params, searchParams]);
  const view = await loadReport(clientId, weekOf(week));
  return { title: view ? `${view.clientName} weekly report: DefWorker` : "Report not found" };
}

export default async function ReportPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ clientId }, { week }] = await Promise.all([params, searchParams]);
  const view = await loadReport(clientId, weekOf(week));
  if (!view) notFound();
  const weekHref = (value: string) => `/dashboard/reports/${clientId}?week=${value}`;

  return (
    <main id="main" className="report-page">
      <nav className="report-page__bar" aria-label="Report">
        <Link className="link" href="/dashboard#reports">
          ← All reports
        </Link>
        <span className="report-page__weeks">
          {view.previousWeek ? (
            <Link className="btn btn--ghost btn--small" href={weekHref(view.previousWeek)}>
              Previous week
            </Link>
          ) : null}
          {view.nextWeek ? (
            <Link className="btn btn--ghost btn--small" href={weekHref(view.nextWeek)}>
              Next week
            </Link>
          ) : null}
          <PrintButton />
        </span>
      </nav>

      <article className="report-doc">
        <header className="report-doc__head">
          <span className="avatar avatar--ink" aria-hidden="true">
            {view.agencyName.slice(0, 1).toUpperCase()}
          </span>
          <span>
            <small>{view.agencyName} · Weekly website report</small>
            <h1>{view.clientName}</h1>
            <p>{view.period}</p>
          </span>
        </header>

        <section className="report-doc__total" aria-label="Summary">
          <p className="report-doc__big">{view.uptime}</p>
          <p>
            uptime across {view.sites.length === 1 ? "1 site" : `${view.sites.length} sites`}. {view.summary}.
          </p>
        </section>

        {view.sites.length === 0 ? (
          <p className="muted">No sites are watched for this client yet.</p>
        ) : (
          <table className="report-doc__table">
            <thead>
              <tr>
                <th scope="col">Site</th>
                <th scope="col">Uptime</th>
                <th scope="col">Outages</th>
                <th scope="col">Response</th>
                <th scope="col">Mobile speed</th>
                <th scope="col">Certificate</th>
              </tr>
            </thead>
            <tbody>
              {view.sites.map((site) => (
                <tr key={site.id}>
                  <th scope="row">
                    <b>{site.name}</b>
                    <small className="mono">{site.host}</small>
                  </th>
                  <td data-label="Uptime">{site.uptime}</td>
                  <td data-label="Outages">{site.outages}</td>
                  <td data-label="Response" className="mono">
                    {site.response}
                  </td>
                  <td data-label="Mobile speed">{site.speed}</td>
                  <td data-label="Certificate">{site.certificate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <section className="report-doc__outages" aria-labelledby="outages-title">
          <h2 id="outages-title">Outages</h2>
          {view.outages.length === 0 ? (
            <p>Every site answered all week.</p>
          ) : (
            <ul>
              {view.outages.map((outage) => (
                <li key={outage.key}>
                  <b>
                    {outage.site} · {outage.when}
                  </b>
                  {outage.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer className="report-doc__foot">
          Response is the mean of the week&apos;s successful checks. Mobile speed is the latest Google PageSpeed score. Times are in UTC. Watched by <Brand />
        </footer>
      </article>
    </main>
  );
}
