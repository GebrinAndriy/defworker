import { DEFAULT_CHECK_INTERVAL_SECONDS, FREE_PLAN_SITE_LIMIT } from "@defworker/core";
import Link from "next/link";
import { PublicShell } from "./components/public-shell";
import { TryDemo } from "./try-demo";

const PREVIEW_SITES = [
  { host: "harbour-co.ie", result: "200 · 182 ms" },
  { host: "maple-dental.ie", result: "502", down: true },
  { host: "greenway-cycles.com", result: "200 · 264 ms" },
  { host: "kinsale-hotel.ie", result: "200 · 311 ms" },
];

export default function HomePage() {
  return (
    <PublicShell>
      <main className="hero">
        <div>
          <p className="hero__eyebrow">For web agencies · {FREE_PLAN_SITE_LIMIT} sites free</p>
          <h1>Know before your client calls.</h1>
          <p className="hero__lead">
            DefWorker checks every site you look after, confirms an outage with a second check, and tells your team by email and Telegram, with the cause and how long it was down.
          </p>
          <div className="hero__actions">
            <TryDemo />
            <Link className="btn btn--ghost" href="/sign-up">
              Create an account
            </Link>
          </div>
          <dl className="hero__facts">
            <div>
              <dt>between checks</dt>
              <dd>{DEFAULT_CHECK_INTERVAL_SECONDS / 60} min</dd>
            </div>
            <div>
              <dt>confirmed before alerting</dt>
              <dd>2×</dd>
            </div>
            <div>
              <dt>to start</dt>
              <dd>€0</dd>
            </div>
          </dl>
        </div>

        <figure className="preview" aria-label="Example: one client site is down">
          <div className="preview__bar">
            <span>Northlane Studio · 4 sites</span>
            <span className="preview__live">live</span>
          </div>
          <ul>
            {PREVIEW_SITES.map((site) => (
              <li key={site.host} className={site.down ? "is-down" : undefined}>
                <span>{site.host}</span>
                <span>{site.result}</span>
              </li>
            ))}
          </ul>
          <div className="preview__alert">
            <b>maple-dental.ie is down</b>
            <span>502 Bad Gateway, confirmed by a second check. Email and Telegram sent.</span>
          </div>
        </figure>
      </main>
    </PublicShell>
  );
}
