import Link from "next/link";
import { Brand } from "./brand";
import { GlassPanel } from "./glass-panel";

const LINKS = [
  { href: "/#product", label: "Product" },
  { href: "/#features", label: "Features" },
  { href: "/#alerts", label: "Alerts" },
  { href: "/#faq", label: "Questions" },
];

// A thin bar needs a softer lens than the library's card defaults, or the links smear.
const GLASS = { scale: -80, chroma: 5, border: 0.12, mapBlur: 8, blur: 3, saturate: 1.6 };

export function SiteNav() {
  return (
    <header className="nav">
      <GlassPanel className="nav__bar" options={GLASS}>
        <Brand />
        <nav className="nav__links" aria-label="Main">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="nav__actions">
          <Link className="nav__signin" href="/sign-in">
            Sign in
          </Link>
          <Link className="btn btn--primary btn--small" href="/sign-up">
            Start free
          </Link>
        </div>
      </GlassPanel>
    </header>
  );
}
