const SPEED = [52, 55, 54, 58, 57, 61, 60, 63, 62, 66, 68, 91];

function Soon() {
  return <span className="soon">Soon</span>;
}

export function Features() {
  return (
    <section className="section" id="features" aria-labelledby="features-title">
      <div className="wrap">
        <h2 id="features-title" className="features__title">
          What DefWorker watches.
          <span>Uptime, response time and every outage.</span>
        </h2>

        <div className="cards">
          <article className="card">
            <h3>Outages confirmed in 2 checks</h3>
            <p>A failed check is repeated a minute later before anyone is alerted. One bad minute stays quiet.</p>
            <div className="card__art" data-motion>
              <div className="toasts" aria-hidden="true">
                <div className="toast-card">
                  <span className="toast-card__icon toast-card__icon--up">✓</span>
                  <span>
                    <b>harbourandco.ie is back</b>
                    <small>Down for 4 minutes</small>
                  </span>
                  <em>9m</em>
                </div>
                <div className="toast-card">
                  <span className="toast-card__icon toast-card__icon--down">!</span>
                  <span>
                    <b>bakery-dublin.ie is down</b>
                    <small>502 on two checks, Telegram sent</small>
                  </span>
                  <em>1h</em>
                </div>
              </div>
            </div>
          </article>

          <article className="card">
            <h3>Alerts for the whole agency</h3>
            <p>Everyone in the agency gets an email, and every Telegram chat or group you connect gets a message, when a site goes down and when it is back.</p>
            <div className="card__art" data-motion>
              <div className="rules" aria-hidden="true">
                <div className="rules__head">
                  <span>Alerts, Northlane Studio</span>
                  <em>3 channels</em>
                </div>
                <div className="rules__row">
                  <span>
                    <b>Email to the team</b>
                    <small>Every member of the agency</small>
                  </span>
                  <i className="switch is-on" />
                </div>
                <div className="rules__row">
                  <span>
                    <b>Telegram, on-call chat</b>
                    <small>Connected with one link</small>
                  </span>
                  <i className="switch is-on" />
                </div>
                <div className="rules__row">
                  <span>
                    <b>Telegram, studio group</b>
                    <small>The bot posts in the group</small>
                  </span>
                  <i className="switch is-on" />
                </div>
              </div>
            </div>
          </article>

          <article className="card">
            <h3>
              PageSpeed scores for every website <Soon />
            </h3>
            <p>Google PageSpeed runs on every site each week, so a heavy new hero image shows up before the client notices.</p>
            <div className="card__art" data-motion>
              <div className="mock-stat mock-stat--small" aria-hidden="true">
                <div className="mock-stat__top">
                  <span>Mobile speed, kinsale-dental.ie</span>
                  <span className="mock-stat__range">Weekly</span>
                </div>
                <div className="mock-stat__line">
                  <b>91</b>
                  <span className="mini-chip">17 points</span>
                  <small>since last month</small>
                </div>
                <div className="bars bars--short">
                  {SPEED.map((height, i) => (
                    <i key={i} className={i === SPEED.length - 1 ? "is-now" : undefined} style={{ "--h": `${height}%`, "--i": i } as React.CSSProperties} />
                  ))}
                </div>
              </div>
            </div>
          </article>

          <article className="card">
            <h3>Weekly website reports</h3>
            <p>Every Monday each client gets an email from your agency with the week&apos;s uptime, outages, response time and certificate dates, and you can save it as a PDF.</p>
            <div className="card__art" data-motion>
              <div className="report" aria-hidden="true">
                <div className="report__head">
                  <span className="avatar avatar--1">H</span>
                  <span>
                    <b>Harbour &amp; Co</b>
                    <small>Week of 7 December</small>
                  </span>
                </div>
                <p className="report__big">99.98%</p>
                <small>uptime across 3 sites</small>
                <dl>
                  <div>
                    <dt>Outages</dt>
                    <dd>1, for 12 minutes</dd>
                  </div>
                  <div>
                    <dt>Response</dt>
                    <dd>182 ms</dd>
                  </div>
                  <div>
                    <dt>Certificate</dt>
                    <dd>Valid until 14 March</dd>
                  </div>
                </dl>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
