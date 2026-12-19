import { FREE_PLAN_SITE_LIMIT } from "@defworker/core";
import Link from "next/link";
import { Arrow } from "../components/arrow";
import { Brand } from "../components/brand";

export function Closing() {
  return (
    <>
      <section className="section cta" aria-labelledby="cta-title">
        <div className="wrap">
          <div className="cta__panel">
            <h2 id="cta-title">
              Start monitoring
              <br />
              your client websites
            </h2>
            <p className="muted">Free for {FREE_PLAN_SITE_LIMIT} sites. No card needed.</p>
            <Link className="cta__bar" href="/sign-up">
              Start watching your sites
              <span className="cta__go">
                <Arrow />
              </span>
            </Link>
          </div>
        </div>
      </section>
      <footer className="footer">
        <div className="wrap footer__grid">
          <div className="stack">
            <Brand />
            <p className="footer__tag">Quiet nights for web agencies.</p>
          </div>
          <nav aria-label="Product">
            <a href="#product">Product</a>
            <Link href="/sign-in">Dashboard</Link>
          </nav>
          <nav aria-label="Features">
            <a href="#features">Features</a>
            <a href="#alerts">Alerts</a>
          </nav>
          <nav aria-label="Account">
            <Link href="/sign-up">Create an account</Link>
            <Link href="/sign-in">Sign in</Link>
          </nav>
          <nav aria-label="Help">
            <a href="#faq">Questions</a>
          </nav>
        </div>
        <div className="wrap footer__base">© 2026 DefWorker</div>
      </footer>
    </>
  );
}
