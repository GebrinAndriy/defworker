import type { Client } from "@defworker/core";
import Link from "next/link";

export function ReportLinks({ clients }: { clients: Client[] }) {
  if (clients.length === 0) return <p className="muted">Add a client to get a weekly report on their sites.</p>;

  return (
    <ul className="status-links">
      {clients.map((client) => (
        <li key={client.id}>
          <span>
            <strong>{client.name}</strong>
            <small>Uptime, outages, response time and certificates</small>
          </span>
          <Link className="btn btn--ghost btn--small" href={`/dashboard/reports/${client.id}`} aria-label={`Open last week's report for ${client.name}`}>
            Last week
          </Link>
        </li>
      ))}
    </ul>
  );
}
