import { timingSafeEqual } from "node:crypto";

// Vercel Cron sends "Bearer <CRON_SECRET>"; without the variable set, the route refuses everyone.
export function isCronRequest(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 32 || !authorization) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(authorization);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
