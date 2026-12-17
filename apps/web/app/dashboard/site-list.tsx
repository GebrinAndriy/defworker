import type { Client, Site } from "@defworker/core";
import type { SiteOverview } from "@/lib/monitoring/site-overview";
import { removeSiteAction } from "./site-actions";

interface SiteListProps {
  clients: Client[];
  sites: Site[];
  overviews: ReadonlyMap<string, SiteOverview>;
  readOnly: boolean;
}

export function SiteList({ clients, sites, overviews, readOnly }: SiteListProps) {
  if (clients.length === 0) return <p className="panel__empty">Add your first client, then the sites you look after for them.</p>;

  return (
    <div>
      {clients.map((client) => {
        const clientSites = sites.filter((site) => site.clientId === client.id);
        return (
          <div className="client" key={client.id}>
            <h3 className="client__name">
              {client.name} <span>{clientSites.length === 1 ? "1 site" : `${clientSites.length} sites`}</span>
            </h3>
            {clientSites.length === 0 ? (
              <p className="client__empty">No sites yet.</p>
            ) : (
              <ul className="sites">
                {clientSites.map((site) => (
                  <SiteRow key={site.id} site={site} overview={overviews.get(site.id)} readOnly={readOnly} />
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SiteRow({ site, overview, readOnly }: { site: Site; overview: SiteOverview | undefined; readOnly: boolean }) {
  return (
    <li className="site-row">
      <div className="site-row__name">
        <b>{site.name}</b>
        <a href={site.url} target="_blank" rel="noreferrer">
          {site.url}
        </a>
      </div>
      {overview ? <span className={`chip chip--${overview.status}`}>{overview.statusLabel}</span> : <span />}
      <span className="site-row__check">{overview?.lastCheck}</span>
      <span className="site-row__uptime mono">{overview?.uptime ?? "–"}</span>
      {readOnly ? null : (
        <form action={removeSiteAction}>
          <input type="hidden" name="siteId" value={site.id} />
          <button className="btn btn--quiet" type="submit" aria-label={`Remove ${site.name}`}>
            Remove
          </button>
        </form>
      )}
    </li>
  );
}
