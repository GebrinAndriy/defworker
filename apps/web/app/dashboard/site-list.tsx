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
  if (clients.length === 0) return <p>Add your first client, then the sites you look after for them.</p>;

  return (
    <ul>
      {clients.map((client) => {
        const clientSites = sites.filter((site) => site.clientId === client.id);
        return (
          <li key={client.id}>
            <h3>{client.name}</h3>
            {clientSites.length === 0 ? (
              <p>No sites yet.</p>
            ) : (
              <ul>
                {clientSites.map((site) => {
                  const overview = overviews.get(site.id);
                  return (
                    <li key={site.id}>
                      <strong>{site.name}</strong> <span>{site.url}</span>
                      {overview ? (
                        <p>
                          <span data-status={overview.status}>{overview.statusLabel}</span> · <span>{overview.lastCheck}</span>
                          {overview.uptime ? <span> · {overview.uptime} uptime, 30 days</span> : null}
                        </p>
                      ) : null}
                      {readOnly ? null : (
                        <form action={removeSiteAction}>
                          <input type="hidden" name="siteId" value={site.id} />
                          <button type="submit" aria-label={`Remove ${site.name}`}>
                            Remove
                          </button>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
