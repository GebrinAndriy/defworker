"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { BoardSite, OpenIncident } from "./board";
import { IncidentBanner } from "./incident-banner";
import { SiteDrawer } from "./site-drawer";

type Filter = "all" | "down" | "unsteady" | "certificate";

const FILTERS: { id: Filter; label: string; matches: (site: BoardSite) => boolean }[] = [
  { id: "all", label: "All", matches: () => true },
  { id: "down", label: "Down", matches: (site) => site.overview.status === "down" },
  { id: "unsteady", label: "Unsteady", matches: (site) => site.overview.status !== "up" || site.overview.checks.some((mark) => mark !== "up") },
  { id: "certificate", label: "SSL soon", matches: (site) => site.overview.certificate.state === "soon" || site.overview.certificate.state === "expired" },
];

interface SiteBoardProps {
  sites: BoardSite[];
  incidents: OpenIncident[];
  readOnly: boolean;
}

export function SiteBoard({ sites, incidents, readOnly }: SiteBoardProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  useLayoutEffect(() => {
    const place = () => {
      const tab = tabsRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]');
      if (tab) setIndicator({ left: tab.offsetLeft, width: tab.offsetWidth });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [filter]);

  const needle = query.trim().toLowerCase();
  const active = FILTERS.find((item) => item.id === filter) ?? FILTERS[0]!;
  const shown = sites.filter((site) => active.matches(site) && (!needle || `${site.name} ${site.url} ${site.clientName}`.toLowerCase().includes(needle)));
  const opened = sites.find((site) => site.id === openId) ?? null;

  return (
    <>
      {incidents.map((incident) => (
        <IncidentBanner key={incident.id} incident={incident} readOnly={readOnly} onOpen={() => setOpenId(incident.siteId)} />
      ))}

      <div className="bar">
        <div className="tabs" role="tablist" aria-label="Filter sites" ref={tabsRef}>
          <span className="tabs__ind" aria-hidden="true" style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }} />
          {FILTERS.map((item) => (
            <button key={item.id} type="button" role="tab" aria-selected={filter === item.id} onClick={() => setFilter(item.id)}>
              {item.label} <em>{sites.filter(item.matches).length}</em>
            </button>
          ))}
        </div>
        <label className="search">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" />
            <path d="m10.5 10.5 3 3" />
          </svg>
          <span className="visually-hidden">Search sites</span>
          <input type="search" name="q" autoComplete="off" spellCheck={false} placeholder="Search sites or clients…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
      </div>

      <div className="table" role="table" aria-label="Sites">
        <div className="tr th" role="row">
          <span role="columnheader">Site</span>
          <span role="columnheader">Last 30 checks</span>
          <span role="columnheader">Response</span>
          <span role="columnheader">SSL</span>
          <span role="columnheader">Uptime, 30 days</span>
          <span role="columnheader">Status</span>
        </div>
        {shown.map((site, n) => (
          <div
            key={site.id}
            className="tr"
            role="row"
            tabIndex={0}
            data-site
            style={{ "--n": n } as React.CSSProperties}
            onClick={() => setOpenId(site.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setOpenId(site.id);
              }
            }}
          >
            <span className="site" role="cell">
              <b>{site.name}</b>
              <small>{site.clientName}</small>
            </span>
            <span className="strip" role="cell" aria-label={`Last ${site.overview.checks.length} checks`}>
              {site.overview.checks.map((mark, i) => (
                <i key={i} className={mark === "up" ? undefined : mark} />
              ))}
            </span>
            <span className={`ms${site.overview.status === "down" ? " ms--down" : ""}`} role="cell">
              {site.overview.response}
            </span>
            <span className={`ms ssl ssl--${site.overview.certificate.state}`} role="cell" title={`Certificate: ${site.overview.certificate.long}`}>
              {site.overview.certificate.short}
            </span>
            <span className="ms" role="cell">
              {site.overview.uptime ?? "–"}
            </span>
            <span role="cell">
              <span className={`chip chip--${site.overview.status}`}>{site.overview.statusLabel}</span>
            </span>
          </div>
        ))}
        {shown.length === 0 ? <p className="table__empty">{sites.length === 0 ? "No sites yet. Use Add site above to start watching one." : "No sites match."}</p> : null}
      </div>

      <SiteDrawer site={opened} readOnly={readOnly} onClose={() => setOpenId(null)} />
    </>
  );
}
