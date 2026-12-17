import { isIpLiteral, isPublicIp } from "./ip-address";

export const ALLOWED_PORTS: ReadonlySet<string> = new Set(["", "80", "443", "8080", "8443"]);
const INTERNAL_SUFFIXES = ["localhost", "local", "internal", "home.arpa", "localdomain"];

export type ResolveHost = (hostname: string) => Promise<string[]>;

export type FetchTargetCheck = { ok: true; addresses: string[] } | { ok: false; reason: "invalid" | "port_not_allowed" | "not_public" | "unresolvable" };

function isInternalName(hostname: string): boolean {
  const name = hostname.replace(/\.$/, "").toLowerCase();
  return INTERNAL_SUFFIXES.some((suffix) => name === suffix || name.endsWith(`.${suffix}`));
}

// Fetch only from the returned addresses and check again on every redirect:
// checking a name and then letting the HTTP client resolve it again leaves room for DNS rebinding.
export async function checkFetchTarget(resolve: ResolveHost, url: string): Promise<FetchTargetCheck> {
  if (!URL.canParse(url)) return { ok: false, reason: "invalid" };
  const { protocol, port, hostname } = new URL(url);
  if (protocol !== "http:" && protocol !== "https:") return { ok: false, reason: "invalid" };
  if (!ALLOWED_PORTS.has(port)) return { ok: false, reason: "port_not_allowed" };

  if (isIpLiteral(hostname)) {
    const address = hostname.replace(/^\[|\]$/g, "");
    return isPublicIp(address) ? { ok: true, addresses: [address] } : { ok: false, reason: "not_public" };
  }
  if (isInternalName(hostname)) return { ok: false, reason: "not_public" };

  let addresses: string[];
  try {
    addresses = await resolve(hostname);
  } catch {
    return { ok: false, reason: "unresolvable" };
  }
  if (addresses.length === 0) return { ok: false, reason: "unresolvable" };
  // Every record must be public: one private record is enough to reach the inside.
  if (!addresses.every(isPublicIp)) return { ok: false, reason: "not_public" };
  return { ok: true, addresses };
}
