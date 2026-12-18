import "server-only";
import { consumeRateLimits, type RateLimitRule } from "@defworker/core";
import { createRateLimitCounter } from "@defworker/db";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { getDb } from "@/lib/db";
import { tooManyAttemptsMessage } from "./rate-limit-message";

export type RateLimitScope = { scope: string; value: string; rule: RateLimitRule };

// Vercel sets x-real-ip itself, so a visitor cannot pick their own address.
export async function clientIp(): Promise<string> {
  const list = await headers();
  return list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

// The table keeps a hash, never an IP address or an email.
function rateLimitKey(scope: string, value: string): string {
  return `${scope}:${createHash("sha256").update(value).digest("hex")}`;
}

export async function rateLimitMessage(scopes: readonly RateLimitScope[]): Promise<string | null> {
  const checks = scopes.map(({ scope, value, rule }) => ({ key: rateLimitKey(scope, value), rule }));
  const result = await consumeRateLimits(createRateLimitCounter(getDb()), checks, new Date());
  return result.allowed ? null : tooManyAttemptsMessage(result.retryAfterMs);
}
