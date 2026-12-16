export const MAX_AGENCY_SLUG_LENGTH = 40;

const FALLBACK_SLUG = "agency";

export function toAgencySlug(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_AGENCY_SLUG_LENGTH)
    .replace(/-+$/, "");
  return slug || FALLBACK_SLUG;
}

export function withSlugSuffix(slug: string, suffix: string): string {
  return `${slug.slice(0, MAX_AGENCY_SLUG_LENGTH - suffix.length - 1).replace(/-+$/, "")}-${suffix}`;
}
