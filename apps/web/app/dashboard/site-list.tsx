import type { Client, Site } from "@defworker/core";
import { removeSiteAction } from "./site-actions";

export function SiteList({ clients, sites }: { clients: Client[]; sites: Site[] }) {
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
                {clientSites.map((site) => (
                  <li key={site.id}>
                    <strong>{site.name}</strong> <span>{site.url}</span>
                    <form action={removeSiteAction}>
                      <input type="hidden" name="siteId" value={site.id} />
                      <button type="submit" aria-label={`Remove ${site.name}`}>
                        Remove
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
