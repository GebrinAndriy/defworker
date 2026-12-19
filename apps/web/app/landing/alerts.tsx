import { TelegramMark } from "../components/telegram-mark";

const PLATFORMS = ["WordPress", "Shopify", "Webflow", "Next.js", "Squarespace", "Wix", "Framer", "Drupal"];

// Worded like the bot's real messages in @defworker/core's incident-telegram.ts.
export function Alerts() {
  return (
    <section className="section" id="alerts" aria-labelledby="alerts-title">
      <div className="wrap split split--art">
        <div className="stack">
          <h2 id="alerts-title">Downtime alerts on Telegram and email</h2>
          <p className="lead">Telegram for the person on call, email for the whole team. Each alert says which site is down, since when and why, and a second one says when it is back.</p>
          <p className="alerts__next">Web push and an Android app are next.</p>
        </div>
        <div className="art-ground relay" data-motion role="img" aria-label="A Telegram chat with the DefWorker bot: bakery-dublin.ie is down, then back up 12 minutes later, and the same alert as an email to the team">
          <div className="chat" aria-hidden="true">
            <div className="chat__head">
              <TelegramMark className="chat__avatar" />
              <span>
                <b>DefWorker alerts</b>
                <small>bot</small>
              </span>
            </div>
            <div className="chat__body">
              <div className="bubble bubble--down">
                <b>bakery-dublin.ie is down</b>
                <span className="bubble__url">https://bakery-dublin.ie</span>
                <span>Since 2026-12-17 03:12 UTC: it answered with an error status.</span>
                <time>03:13</time>
              </div>
              <div className="bubble bubble--up">
                <b>bakery-dublin.ie is back up</b>
                <span className="bubble__url">https://bakery-dublin.ie</span>
                <span>It was down for 12 minutes, from 2026-12-17 03:12 UTC.</span>
                <time>03:24</time>
              </div>
            </div>
          </div>
          <div className="mail" aria-hidden="true">
            <svg className="mail__icon" viewBox="0 0 24 24">
              <rect x="3" y="5" width="18" height="14" rx="2.5" />
              <path d="m4 7 8 6 8-6" />
            </svg>
            <span>
              <b>Down: bakery-dublin.ie</b>
              <small>To everyone in your agency · 03:13</small>
            </span>
          </div>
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
