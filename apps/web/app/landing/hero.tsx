import { FREE_PLAN_SITE_LIMIT } from "@defworker/core";
import Link from "next/link";
import { preload } from "react-dom";
import { Arrow } from "../components/arrow";
import { TryDemo } from "../try-demo";

const ROWS = [
  { site: "bakery-dublin.ie", client: "Harbour & Co", response: "502", state: "down" },
  { site: "harbourandco.ie", client: "Harbour & Co", response: "182 ms", state: "up" },
  { site: "kinsale-dental.ie", client: "Kinsale Dental", response: "2.4 s", state: "slow" },
  { site: "northlane.studio", client: "Northlane Studio", response: "96 ms", state: "up" },
  { site: "greenway-cycles.ie", client: "Greenway Cycles", response: "210 ms", state: "up" },
];
const CHIP = { up: "Up", slow: "Slow", down: "Down" } as const;

export function Hero() {
  // The photo is a CSS background, which the browser finds late; this puts it in the head.
  preload("/hero-architecture.webp", { as: "image", fetchPriority: "high" });
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap hero__grid">
        <div className="hero__text">
          <TryDemo className="pill">
            <span className="pill__tag">Live</span>Try the demo, no sign-up
            <Arrow />
          </TryDemo>
          <h1 id="hero-title">
            Website monitoring <span className="hl">for web agencies</span>
          </h1>
          <p className="hero__lead">
            DefWorker checks every client site and confirms a failure with a second check before it alerts you. Free for your first {FREE_PLAN_SITE_LIMIT} sites.
          </p>
          <div className="btn-row">
            <Link className="btn btn--primary btn--large" href="/sign-up">
              Start watching your sites
              <Arrow />
            </Link>
            <a className="btn btn--ghost btn--large" href="#product">
              See how it works
            </a>
          </div>
          <p className="hero__proof">Alerts by email and Telegram.</p>
        </div>

        <div className="hero__art" data-motion role="img" aria-label="DefWorker's list of client sites with one site down, and the incident card for it">
          <div className="mock-win" aria-hidden="true">
            <div className="mock-win__bar">
              <span className="dots">
                <i />
                <i />
                <i />
              </span>
              DefWorker, Northlane Studio
            </div>
            <div className="mock-win__body">
              <div className="mock-side">
                <span className="is-on">Sites</span>
                <span>Incidents</span>
                <span>Alerts</span>
                <span className="mock-side__label">Clients</span>
                <span>Harbour &amp; Co</span>
                <span>Kinsale Dental</span>
              </div>
              <div className="mock-main">
                <div className="mock-main__head">
                  <b>Sites</b>
                  <span className="mock-btn">Add site</span>
                </div>
                <div className="mock-tabs">
                  <span className="is-on">All 24</span>
                  <span>Down 1</span>
                  <span>Unsteady 2</span>
                </div>
                {ROWS.map((row) => (
                  <div className="mock-row" key={row.site}>
                    <span className={`dot dot--${row.state}`} />
                    <span>
                      <b>{row.site}</b>
                      <small>{row.client}</small>
                    </span>
                    <span className="mono">{row.response}</span>
                    <span className={`mini-chip mini-chip--${row.state}`}>{CHIP[row.state as keyof typeof CHIP]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mock-note" aria-hidden="true">
            <div className="mock-note__head">
              <b>bakery-dublin.ie</b>
              <span className="mini-chip mini-chip--up step" style={{ "--i": 4 } as React.CSSProperties}>
                Resolved
              </span>
            </div>
            <p className="step" style={{ "--i": 1 } as React.CSSProperties}>
              <i className="warn">!</i>
              <span>
                <b>502 Bad Gateway</b> at 03:12
              </span>
            </p>
            <p className="step" style={{ "--i": 2 } as React.CSSProperties}>
              <i>✓</i>
              <span>
                Confirmed by a <b>second check</b>
              </span>
            </p>
            <p className="step" style={{ "--i": 3 } as React.CSSProperties}>
              <i>✓</i>
              <span>
                Back up at 03:24, <b>down 12 min</b>
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
