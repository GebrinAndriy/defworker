export const MAX_SITE_URL_LENGTH = 2048;

export type SiteUrlResult = { ok: true; url: string; hostname: string } | { ok: false; reason: "invalid" | "unsupported_protocol" | "has_credentials" };

// Shape only. Whether the address is safe to fetch (no private networks) is the SSRF guard's job.
export function normalizeSiteUrl(input: string): SiteUrlResult {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > MAX_SITE_URL_LENGTH) return { ok: false, reason: "invalid" };

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^[^:/]+:\d+(\/|$)/.test(trimmed);
  let url: URL;
  try {
    url = new URL(hasScheme ? trimmed : `https://${trimmed}`);
  } catch {
    return { ok: false, reason: "invalid" };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, reason: "unsupported_protocol" };
  if (url.username || url.password) return { ok: false, reason: "has_credentials" };
  if (!url.hostname.includes(".") || url.hostname.endsWith(".")) return { ok: false, reason: "invalid" };

  url.hash = "";
  return { ok: true, url: url.toString(), hostname: url.hostname };
}
