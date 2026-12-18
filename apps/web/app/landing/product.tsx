const SITES = [
  { initials: "HC", tone: 1, client: "Harbour & Co", site: "bakery-dublin.ie, 502", state: "down", label: "Alerted" },
  { initials: "KD", tone: 3, client: "Kinsale Dental", site: "kinsale-dental.ie, 2.4 s", state: "slow", label: "Slow" },
  { initials: "NS", tone: 4, client: "Northlane Studio", site: "northlane.studio, 96 ms", state: "up", label: "Up" },
  { initials: "HC", tone: 1, client: "Harbour & Co", site: "harbourandco.ie, 182 ms", state: "up", label: "Up" },
  { initials: "GC", tone: 2, client: "Greenway Cycles", site: "greenway-cycles.ie, 210 ms", state: "up", label: "Up" },
  { initials: "MH", tone: 5, client: "Mossfield Hotel", site: "mossfield-hotel.ie, 140 ms", state: "up", label: "Up" },
  { initials: "KD", tone: 3, client: "Kinsale Dental", site: "book.kinsale-dental.ie, 320 ms", state: "up", label: "Up" },
];
const BARS = [62, 58, 55, 57, 52, 50, 54, 49, 47, 51, 46, 44, 40, 34];

export function Product() {
  return (
    <section className="section" id="product" aria-labelledby="product-title">
      <div className="wrap">
        <div className="split">
          <h2 id="product-title">One dashboard for every client website</h2>
          <div className="split__aside">
            <p>Sites sit in one list with their status and the client they belong to. Open one to see its response time over the last 30 checks and every outage it had.</p>
            <a className="link" href="#features">
              See what each check covers →
            </a>
          </div>
        </div>

        <div className="showcase" data-motion role="img" aria-label="The DefWorker site list beside a response time chart">
          <div className="mock-win" aria-hidden="true">
            <div className="mock-win__bar">
              <span className="dots">
                <i />
                <i />
                <i />
              </span>
              Northlane Studio <span className="crumb">/</span> <b>Sites</b>
            </div>
            <ul className="mock-list">
              {SITES.map((site, i) => (
                <li key={i}>
                  <span className={`avatar avatar--${site.tone}`}>{site.initials}</span>
                  <span>
                    <b>{site.client}</b>
                    <small>{site.site}</small>
                  </span>
                  <span className={`mini-chip mini-chip--${site.state}`}>{site.label}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mock-stat" aria-hidden="true">
            <div className="mock-stat__top">
              <span>Response time, northlane.studio</span>
              <span className="mock-stat__range">Last 14 days</span>
            </div>
            <div className="mock-stat__line">
              <b>410 ms</b>
              <span className="mini-chip">450 ms faster</span>
              <small>since the images were resized</small>
            </div>
            <div className="bars">
              {BARS.map((height, i) => (
                <i key={i} className={i === BARS.length - 1 ? "is-now" : undefined} style={{ "--h": `${height + 30}%`, "--i": i } as React.CSSProperties} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
