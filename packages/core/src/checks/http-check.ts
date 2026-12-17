import { checkFetchTarget, type ResolveHost } from "../net/fetch-target";

export const MAX_REDIRECTS = 5;

export const CHECK_FAILURES = ["invalid", "not_public", "port_not_allowed", "unresolvable", "timeout", "connection", "http_status", "too_many_redirects"] as const;

export type CheckFailure = (typeof CHECK_FAILURES)[number];

export type CheckResult =
  | { outcome: "up"; statusCode: number; responseMs: number }
  | { outcome: "down"; failure: CheckFailure; statusCode: number | null; responseMs: number };

export interface HttpResponse {
  status: number;
  location: string | null;
}

export class RequestTimeoutError extends Error {
  constructor() {
    super("The request timed out");
    this.name = "RequestTimeoutError";
  }
}

export interface HttpCheckDeps {
  resolve: ResolveHost;
  // Must not follow redirects itself, and must throw RequestTimeoutError when it gives up waiting.
  request: (url: string, addresses: string[]) => Promise<HttpResponse>;
  clock: () => number;
}

export async function runHttpCheck({ resolve, request, clock }: HttpCheckDeps, url: string): Promise<CheckResult> {
  const startedAt = clock();
  const down = (failure: CheckFailure, statusCode: number | null = null): CheckResult => ({ outcome: "down", failure, statusCode, responseMs: clock() - startedAt });

  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    // Checked on every hop: a public site may redirect to an internal address.
    const target = await checkFetchTarget(resolve, current);
    if (!target.ok) return down(target.reason);

    let response: HttpResponse;
    try {
      response = await request(current, target.addresses);
    } catch (error) {
      return down(error instanceof RequestTimeoutError ? "timeout" : "connection");
    }

    if (response.status >= 300 && response.status < 400 && response.location) {
      if (!URL.canParse(response.location, current)) return down("invalid", response.status);
      current = new URL(response.location, current).toString();
      continue;
    }
    if (response.status >= 400) return down("http_status", response.status);
    return { outcome: "up", statusCode: response.status, responseMs: clock() - startedAt };
  }
  return down("too_many_redirects");
}
