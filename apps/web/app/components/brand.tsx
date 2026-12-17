import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="2.5" width="20" height="5.5" rx="2.75" />
        <rect x="2" y="9.25" width="14" height="5.5" rx="2.75" />
        <rect x="2" y="16" width="8" height="5.5" rx="2.75" />
      </svg>
      DefWorker
    </Link>
  );
}
