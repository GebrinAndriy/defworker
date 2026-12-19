"use client";

import { useEffect, useRef, useState } from "react";
import { responseChartPaths } from "@/lib/monitoring/response-chart";
import type { BoardSite } from "./board";
import { removeSiteAction } from "./site-actions";

const CLOSE_MS = 220;

export function SiteDrawer({ site, readOnly, onClose }: { site: BoardSite | null; readOnly: boolean; onClose: () => void }) {
  // Keep showing the last site while the drawer slides out.
  const [shown, setShown] = useState<BoardSite | null>(site);
  const [entered, setEntered] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  if (site && site !== shown) setShown(site);
  const open = Boolean(site) && entered;

  useEffect(() => {
    if (site) {
      // One frame in the closed position first, so the slide-in has somewhere to start from.
      const frame = requestAnimationFrame(() => setEntered(true));
      return () => cancelAnimationFrame(frame);
    }
    const timer = setTimeout(() => {
      setEntered(false);
      setShown(null);
    }, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [site]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!shown) return null;
  const { overview } = shown;
  const chart = responseChartPaths(overview.responseTimes);

  return (
    <>
      <div className={`scrim${open ? " is-open" : ""}`} onClick={onClose} aria-hidden="true" />
      <aside className={`drawer${open ? " is-open" : " is-closing"}`} role="dialog" aria-modal="true" aria-label={`${shown.name} details`}>
        <header className="drawer__head">
          <div>
            <b>{shown.name}</b>
            <small>
              {shown.clientName} ·{" "}
              <a href={shown.url} target="_blank" rel="noreferrer">
                {shown.url}
              </a>
            </small>
          </div>
          <button ref={closeRef} className="icon-btn" type="button" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="m4 4 8 8M12 4l-8 8" />
            </svg>
          </button>
        </header>

        <div className="drawer__status">
          <span className={`chip chip--${overview.status}`}>
            {overview.statusLabel}, {overview.lastCheck}
          </span>
        </div>

        <p className="drawer__label">Response time, last {overview.responseTimes.length} checks</p>
        {chart ? (
          <svg className="chart" viewBox="0 0 300 110" preserveAspectRatio="none" aria-hidden="true">
            <path className="area" d={chart.area} />
            <path className="line" d={chart.line} pathLength={1} />
          </svg>
        ) : (
          <p className="drawer__empty">
            {overview.responseTimes.length < 2 ? "The chart appears after a few checks." : "Nothing to chart: the site has not answered in the recent checks."}
          </p>
        )}

        <dl className="facts">
          <div>
            <dt>Uptime, 30 days</dt>
            <dd>{overview.uptime ?? "–"}</dd>
          </div>
          <div>
            <dt>Last response</dt>
            <dd>{overview.response}</dd>
          </div>
          <div>
            <dt>Certificate</dt>
            <dd className={`ssl--${overview.certificate.state}`}>{overview.certificate.long}</dd>
          </div>
        </dl>

        <p className="drawer__label">Mobile speed, weekly from Google PageSpeed</p>
        <div className="speed">
          <b className={shown.speed.rating ? `speed__score speed--${shown.speed.rating}` : "speed__score"}>{shown.speed.score}</b>
          {shown.speed.bars.length > 1 ? (
            <span className="speed__bars" aria-hidden="true">
              {shown.speed.bars.map((score, i) => (
                <i key={i} style={{ "--h": `${Math.max(score, 4)}%` } as React.CSSProperties} />
              ))}
            </span>
          ) : null}
          <p>{shown.speed.detail}</p>
        </div>

        <p className="drawer__label">Timeline</p>
        {shown.events.length === 0 ? (
          <p className="drawer__empty">No outages in the last 30 days.</p>
        ) : (
          <ol className="timeline">
            {shown.events.map((event, i) => (
              <li key={i}>
                <time>{event.at}</time>
                <span className={`timeline__dot--${event.tone}`}>{event.text}</span>
              </li>
            ))}
          </ol>
        )}

        {readOnly ? null : (
          <form className="drawer__remove" action={removeSiteAction} onSubmit={onClose}>
            <input type="hidden" name="siteId" value={shown.id} />
            <button className="btn btn--quiet" type="submit">
              Remove this site
            </button>
          </form>
        )}
      </aside>
    </>
  );
}
