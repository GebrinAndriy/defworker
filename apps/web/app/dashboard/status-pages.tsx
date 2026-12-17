import type { Client } from "@defworker/core";
import Link from "next/link";
import { publishStatusPageAction, unpublishStatusPageAction } from "./status-actions";

interface StatusPagesProps {
  agencySlug: string;
  appUrl: string;
  clients: Client[];
  readOnly: boolean;
}

export function StatusPages({ agencySlug, appUrl, clients, readOnly }: StatusPagesProps) {
  if (clients.length === 0) return <p className="muted">Add a client to give them a public page with the status of their sites.</p>;

  return (
    <ul className="status-links">
      {clients.map((client) => {
        const path = client.statusSlug ? `/status/${agencySlug}/${client.statusSlug}` : null;
        return (
          <li key={client.id}>
            <span>
              <strong>{client.name}</strong>
              {path ? (
                <Link className="mono" href={path} target="_blank">
                  {appUrl.replace(/^https?:\/\//, "")}
                  {path}
                </Link>
              ) : (
                <small>No public page</small>
              )}
            </span>
            {readOnly ? null : (
              <form action={path ? unpublishStatusPageAction : publishStatusPageAction}>
                <input type="hidden" name="clientId" value={client.id} />
                <button className={path ? "btn btn--quiet" : "btn btn--ghost btn--small"} type="submit" aria-label={`${path ? "Turn off" : "Publish"} the status page for ${client.name}`}>
                  {path ? "Turn off" : "Publish"}
                </button>
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}
