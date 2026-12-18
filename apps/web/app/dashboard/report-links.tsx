import type { Client } from "@defworker/core";
import Link from "next/link";
import { ReportEmailForm } from "./report-email-form";

export function ReportLinks({ clients, readOnly }: { clients: Client[]; readOnly: boolean }) {
  if (clients.length === 0) return <p className="muted">Add a client to get a weekly report on their sites.</p>;

  return (
    <ul className="report-links">
      {clients.map((client) => (
        <li key={client.id}>
          <span>
            <strong>{client.name}</strong>
            <small>{client.reportEmail ? `Emailed every Monday to ${client.reportEmail}` : "Not emailed yet"}</small>
          </span>
          {readOnly ? null : <ReportEmailForm clientId={client.id} clientName={client.name} email={client.reportEmail} />}
          <Link className="btn btn--ghost btn--small" href={`/dashboard/reports/${client.id}`} aria-label={`Open last week's report for ${client.name}`}>
            Last week
          </Link>
        </li>
      ))}
    </ul>
  );
}
