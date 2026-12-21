import type { Account, Client, Site } from "@defworker/core";
import { Brand } from "../components/brand";
import { signOutAction } from "./actions";

const CLIENT_COLOURS = ["#1d3a5f", "#7a4b2a", "#2f6b3a", "#5b5f66", "#6a3d6e", "#0b6b77"];

interface SidebarProps {
  account: Account;
  clients: Client[];
  sites: Site[];
  openIncidents: number;
}

export function Sidebar({ account, clients, sites, openIncidents }: SidebarProps) {
  const demo = account.agency.isDemo;
  return (
    <aside className="side">
      <Brand href="/dashboard" />
      <div className="ws">
        <span className="ws__logo" aria-hidden="true">
          {account.agency.name.slice(0, 1).toUpperCase()}
        </span>
        <span>
          <b>{account.agency.name}</b>
          <small>{demo ? "Demo agency" : account.email}</small>
        </span>
      </div>

      <nav className="side__nav" aria-label="Main">
        <a className="is-on" href="#sites">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="5.5" />
            <path d="M2.5 8h11M8 2.5c1.6 1.7 1.6 9.3 0 11" />
          </svg>
          Sites<em>{sites.length}</em>
        </a>
        <a href="#incidents">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 2.5 14 13H2z" />
            <path d="M8 6.5v3M8 11.2v.1" />
          </svg>
          Incidents{openIncidents > 0 ? <em className="hot">{openIncidents}</em> : null}
        </a>
        <a href="#alerts">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 11V7.5a4 4 0 0 1 8 0V11l1 1.5H3z" />
            <path d="M6.5 14h3" />
          </svg>
          Alerts
        </a>
        <a href="#status">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 13.5h11M4 11V8M7 11V5M10 11V7M13 11V4" />
          </svg>
          Status pages
        </a>
        <a href="#reports">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 2.5h5l3 3v8H4z" />
            <path d="M9 2.5v3h3" />
          </svg>
          Reports
        </a>
        {demo ? null : (
          <a href="#account">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <rect x="3" y="7" width="10" height="6.5" rx="1.5" />
              <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
            </svg>
            Password
          </a>
        )}
      </nav>

      {clients.length > 0 ? (
        <>
          <p className="side__label">Clients</p>
          <ul className="side__clients">
            {clients.map((client, i) => (
              <li key={client.id}>
                <i style={{ background: CLIENT_COLOURS[i % CLIENT_COLOURS.length] }} />
                {client.name}
                <em>{sites.filter((site) => site.clientId === client.id).length}</em>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <div className="side__foot">
        <span className="live">
          <i />
          Checking {sites.length === 1 ? "1 site" : `${sites.length} sites`}
        </span>
        <form action={signOutAction}>
          <button className="btn btn--ghost btn--small" type="submit">
            {demo ? "Leave the demo" : "Sign out"}
          </button>
        </form>
      </div>
    </aside>
  );
}
