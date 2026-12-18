import { createStatusPageRepository } from "@defworker/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { Brand } from "@/app/components/brand";
import { getDb } from "@/lib/db";
import { statusView, statusWindowStart } from "@/lib/status/status-view";
import { slugParamSchema } from "@/lib/status/slug";

type Params = Promise<{ agency: string; client: string }>;

const loadStatus = cache(async (agency: string, client: string) => {
  await connection();
  const parsed = { agency: slugParamSchema.safeParse(agency), client: slugParamSchema.safeParse(client) };
  if (!parsed.agency.success || !parsed.client.success) return null;

  const now = new Date();
  const data = await createStatusPageRepository(getDb()).find(parsed.agency.data, parsed.client.data, statusWindowStart(now));
  return data && statusView(data, now);
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { agency, client } = await params;
  const view = await loadStatus(agency, client);
  return { title: view ? `${view.clientName} status` : "Status page not found", robots: { index: false } };
}

export default async function StatusPage({ params }: { params: Params }) {
  const { agency, client } = await params;
  const view = await loadStatus(agency, client);
  if (!view) notFound();

  return (
    <main id="main" className="status-page">
      <header className="status-page__head">
        <span className="avatar avatar--ink" aria-hidden="true">
          {view.clientName.slice(0, 1).toUpperCase()}
        </span>
        <h1>{view.clientName}</h1>
      </header>

      <p className={`status-page__headline status-page__headline--${view.headline.tone}`} role="status">
        {view.headline.text}
      </p>

      {view.sites.length === 0 ? (
        <p className="status-page__empty">No sites are watched for this client yet.</p>
      ) : (
        <ul className="status-page__sites">
          {view.sites.map((site) => (
            <li key={site.id}>
              <div className="status-page__site">
                <span>
                  <b>{site.name}</b>
                  <small className="mono">{site.host}</small>
                </span>
                <span className={site.down ? "status-page__state is-down" : "status-page__state"}>{site.down ? "Down" : site.uptime}</span>
              </div>
              <ol className="status-page__days" aria-label={`${site.name}, last 90 days`}>
                {site.days.map((day) => (
                  <li key={day.label} className={`day day--${day.mark}`} title={day.label}>
                    <span className="visually-hidden">{day.label}</span>
                  </li>
                ))}
              </ol>
              <div className="status-page__scale" aria-hidden="true">
                <span>90 days ago</span>
                <span>Today</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <section className="status-page__notes" aria-labelledby="notes-title">
        <h2 id="notes-title">Past 90 days</h2>
        {view.notes.length === 0 ? (
          <p>No outages.</p>
        ) : (
          <ul>
            {view.notes.map((note) => (
              <li key={note.key}>
                <b>{note.day}</b>
                {note.text}
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="status-page__foot">
        Times are in UTC. Watched by <Brand />
      </footer>
    </main>
  );
}
