import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "./brand";

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="public">
      <header className="public__head">
        <Brand />
        <nav aria-label="Account">
          <Link href="/sign-in">Sign in</Link>
          <Link className="btn btn--ghost btn--small" href="/sign-up">
            Create an account
          </Link>
        </nav>
      </header>
      {children}
      <footer className="public__foot">DefWorker watches client sites for web agencies.</footer>
    </div>
  );
}
