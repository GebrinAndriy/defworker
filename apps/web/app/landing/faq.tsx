import { DEFAULT_CHECK_INTERVAL_SECONDS, FREE_PLAN_SITE_LIMIT } from "@defworker/core";
import Link from "next/link";

const MINUTES = DEFAULT_CHECK_INTERVAL_SECONDS / 60;

const QUESTIONS = [
  { q: "How often is a site checked?", a: `Every ${MINUTES} minutes. A failed check is repeated a minute later, and you get an alert only if that one fails too.` },
  { q: "What does the free plan include?", a: `${FREE_PLAN_SITE_LIMIT} sites with uptime checks, response times, 30 days of incident history, and alerts by email and Telegram.` },
  { q: "Will my clients see the DefWorker name?", a: "Only as a small line at the bottom of their status page and weekly report. The report email comes with your agency's name, and when a client replies, the answer reaches you." },
  { q: "Do I need to install anything on the site?", a: "No. DefWorker checks the public address, so any host and any platform work." },
  { q: "Where do alerts arrive?", a: "By email to everyone in your agency, and in any Telegram chat or group you connect from the dashboard." },
  { q: "Can I stop at any time?", a: "Yes. Remove a site and its checks stop." },
];

export function Faq() {
  return (
    <section className="section" id="faq" aria-labelledby="faq-title">
      <div className="wrap faq">
        <div className="stack">
          <h2 id="faq-title">Questions</h2>
          <p className="muted">Want to see it working first? The demo agency is live.</p>
          <div className="plan">
            <p className="plan__head">
              <b>Free plan</b>
              <span className="mini-chip">No card</span>
            </p>
            <ul className="ticks ticks--plan">
              <li>{FREE_PLAN_SITE_LIMIT} client sites</li>
              <li>A check every {MINUTES} minutes</li>
              <li>Telegram and email alerts</li>
              <li>30 days of incident history</li>
            </ul>
            <Link className="btn btn--primary" href="/sign-up">
              Start free
            </Link>
          </div>
        </div>
        <dl className="qa">
          {QUESTIONS.map((item) => (
            <div key={item.q}>
              <dt>{item.q}</dt>
              <dd>{item.a}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
