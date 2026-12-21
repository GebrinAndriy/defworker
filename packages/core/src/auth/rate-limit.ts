const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export type RateLimitRule = { limit: number; windowMs: number };

export const RATE_LIMITS = {
  signInPerIp: { limit: 20, windowMs: 15 * MINUTE_MS },
  signInPerEmail: { limit: 8, windowMs: 15 * MINUTE_MS },
  signUpPerIp: { limit: 5, windowMs: HOUR_MS },
  signUpPerEmail: { limit: 3, windowMs: HOUR_MS },
  demoPerIp: { limit: 10, windowMs: HOUR_MS },
  passwordResetPerIp: { limit: 5, windowMs: HOUR_MS },
  passwordResetPerEmail: { limit: 3, windowMs: HOUR_MS },
  passwordChangePerUser: { limit: 8, windowMs: 15 * MINUTE_MS },
  addSitePerAgency: { limit: 20, windowMs: HOUR_MS },
  reportEmailPerAgency: { limit: 10, windowMs: DAY_MS },
  reportEmailPerAddress: { limit: 3, windowMs: DAY_MS },
} satisfies Record<string, RateLimitRule>;

export type RateLimitWindow = { key: string; windowStart: Date; expiresAt: Date };

export interface RateLimitCounter {
  hit(window: RateLimitWindow, now: Date): Promise<number>;
}

export type RateLimitCheck = { key: string; rule: RateLimitRule };

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterMs: number };

export function rateLimitWindow(key: string, rule: RateLimitRule, now: Date): RateLimitWindow {
  const start = Math.floor(now.getTime() / rule.windowMs) * rule.windowMs;
  return { key, windowStart: new Date(start), expiresAt: new Date(start + rule.windowMs) };
}

// Every check counts the attempt, so a caller over one limit cannot dodge it by varying the other key.
export async function consumeRateLimits(counter: RateLimitCounter, checks: readonly RateLimitCheck[], now: Date): Promise<RateLimitResult> {
  let retryAfterMs = 0;
  for (const { key, rule } of checks) {
    const window = rateLimitWindow(key, rule, now);
    const hits = await counter.hit(window, now);
    if (hits > rule.limit) retryAfterMs = Math.max(retryAfterMs, window.expiresAt.getTime() - now.getTime());
  }
  return retryAfterMs > 0 ? { allowed: false, retryAfterMs } : { allowed: true };
}
