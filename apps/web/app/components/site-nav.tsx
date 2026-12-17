import Link from "next/link";
import { Brand } from "./brand";

const LINKS = [
  { href: "/#product", label: "Product" },
  { href: "/#features", label: "Features" },
  { href: "/#alerts", label: "Alerts" },
  { href: "/#faq", label: "Questions" },
];

export function SiteNav() {
  return (
    <header className="nav">
      <div className="wrap nav__bar">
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
      </div>
    </header>
  );
}
