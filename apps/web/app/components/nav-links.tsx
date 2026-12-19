"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type MouseEvent } from "react";

type NavLink = { href: string; label: string };
type Lens = { x: number; width: number; moves: number; entering: boolean };

export function NavLinks({ links }: { links: NavLink[] }) {
  const pathname = usePathname();
  const [lens, setLens] = useState<Lens | null>(null);
  const shown = useRef(false);

  function moveTo(link: HTMLElement) {
    const entering = !shown.current;
    shown.current = true;
    setLens((previous) => ({ x: link.offsetLeft, width: link.offsetWidth, moves: (previous?.moves ?? 0) + 1, entering }));
  }

  function hide() {
    shown.current = false;
    setLens(null);
  }

  // Next ignores a link to the URL it is already on, so a second click on the same section did nothing.
  function jumpAgain(event: MouseEvent<HTMLAnchorElement>, href: string) {
    const [path, id] = href.split("#");
    if (!id || path !== pathname || window.location.hash !== `#${id}`) return;
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: smooth ? "smooth" : "auto" });
  }

  return (
    <nav className="nav__links" aria-label="Main" onPointerLeave={hide} onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && hide()}>
      <span
        className="nav__lens"
        aria-hidden="true"
        data-visible={lens ? "" : undefined}
        data-entering={lens?.entering ? "" : undefined}
        style={lens ? { transform: `translateX(${lens.x}px)`, width: lens.width } : undefined}
      >
        <span key={lens?.moves} className="nav__lens-body" />
      </span>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          onPointerEnter={(event) => moveTo(event.currentTarget)}
          onFocus={(event) => moveTo(event.currentTarget)}
          onClick={(event) => jumpAgain(event, link.href)}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
