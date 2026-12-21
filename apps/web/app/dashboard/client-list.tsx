import type { Client, Site } from "@defworker/core";
import { DeleteClientButton } from "./delete-client-button";

export function ClientList({ clients, sites, readOnly }: { clients: Client[]; sites: Pick<Site, "clientId">[]; readOnly: boolean }) {
  if (clients.length === 0) return <p className="muted">A client is added together with their first site.</p>;

  return (
    <ul className="status-links">
      {clients.map((client) => {
        const siteCount = sites.filter((site) => site.clientId === client.id).length;
        return (
          <li key={client.id}>
            <span>
              <strong>{client.name}</strong>
              <small>{siteCount === 1 ? "1 site" : `${siteCount} sites`}</small>
            </span>
            {readOnly ? null : <DeleteClientButton clientId={client.id} clientName={client.name} siteCount={siteCount} />}
          </li>
        );
      })}
    </ul>
  );
}
