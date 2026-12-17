import type { ReactNode } from "react";
import { SiteNav } from "./site-nav";

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="public">
      <SiteNav />
      {children}
    </div>
  );
}
