const PLATFORMS = ["WordPress", "Shopify", "Webflow", "Next.js", "Squarespace", "Wix", "Framer", "Drupal"];

export function Alerts() {
  return (
    <section className="section" id="alerts" aria-labelledby="alerts-title">
      <div className="wrap split split--art">
        <div className="stack">
          <h2 id="alerts-title">Downtime alerts on Telegram and email</h2>
          <p className="lead">Telegram for the person on call, email for the whole team. Each alert names the site, the client and the error, and a second one says when the site is back.</p>
        </div>
        <div className="art-ground hub" data-motion role="img" aria-label="DefWorker sends alerts to Telegram and email now, and to web push and an Android app later">
          <svg className="hub__lines" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
            <path d="M200 150 L330 70" />
            <path d="M200 150 L330 230" />
            <path className="is-later" d="M200 150 L70 70" />
            <path className="is-later" d="M200 150 L70 230" />
          </svg>
          <span className="hub__core">DefWorker</span>
          <span className="hub__node hub__node--tr">Telegram</span>
          <span className="hub__node hub__node--br">Email</span>
          <span className="hub__node hub__node--tl is-later">Web push · soon</span>
          <span className="hub__node hub__node--bl is-later">Android app · soon</span>
        </div>
      </div>
      <div className="wrap marquee" aria-label="Works with any public website">
        <p>Watches sites built on</p>
        <div className="marquee__view">
          <div className="marquee__track" aria-hidden="true">
            {[...PLATFORMS, ...PLATFORMS].map((name, i) => (
              <span key={i}>{name}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
