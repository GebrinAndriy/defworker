import Link from "next/link";

const SITES = [
  { site: "harbourandco.ie", uptime: "100%", dips: [] as number[] },
  { site: "bakery-dublin.ie", uptime: "99.97%", dips: [61] },
  { site: "shop.harbourandco.ie", uptime: "100%", dips: [] },
  { site: "book.harbourandco.ie", uptime: "100%", dips: [] },
  { site: "api.harbourandco.ie", uptime: "99.99%", dips: [23] },
];
const DAYS = 90;

export function StatusPages() {
  return (
    <section className="section" id="status" aria-labelledby="status-title">
      <div className="wrap split split--art">
        <div className="stack">
          <h2 id="status-title">Status pages for every client website</h2>
          <p className="lead">Give each client a public page that shows the last 90 days. When their site goes down, the page says so before their customers call.</p>
          <ul className="ticks">
            <li>One link per client, on with one click</li>
            <li>90 days of history, one bar a day</li>
            <li>Outages written in plain words</li>
          </ul>
          <Link className="link" href="/status/demo/harbour-and-co">
            See a live status page →
          </Link>
        </div>
        <div className="art-ground" data-motion>
          <div className="status" aria-hidden="true">
            <div className="status__head">
              <span className="avatar avatar--ink">H</span>
              <b>Harbour &amp; Co</b>
              <span className="mono">Last 90 days</span>
            </div>
            <p className="status__ok">All sites are up</p>
            {SITES.map((row) => (
              <div className="status__row" key={row.site}>
                <span>
                  <b>{row.site}</b>
                  <small>{row.uptime} uptime</small>
                </span>
                <span className="days">
                  {Array.from({ length: DAYS }, (_, day) => (
                    <i key={day} className={row.dips.includes(day) ? "dip" : undefined} style={{ "--d": day } as React.CSSProperties} />
                  ))}
                </span>
              </div>
            ))}
            <p className="status__note">
              <b>12 December</b>
              bakery-dublin.ie was down from 03:12 to 03:24 UTC (12 minutes): it answered with an error status.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
