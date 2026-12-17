import { RequestTimeoutError, type HttpResponse } from "@defworker/core";

export const REQUEST_TIMEOUT_MS = 10_000;
const USER_AGENT = "DefWorker uptime check";

// Workers fetch cannot be pinned to the checked addresses; Cloudflare itself refuses private and
// loopback targets (error 1003 / 1016), which covers a name that changes after our DNS check.
export function createRequest(fetchImpl: typeof fetch, timeoutMs = REQUEST_TIMEOUT_MS) {
  return async (url: string): Promise<HttpResponse> => {
    let response: Response;
    try {
      response = await fetchImpl(url, { redirect: "manual", signal: AbortSignal.timeout(timeoutMs), headers: { "user-agent": USER_AGENT } });
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") throw new RequestTimeoutError();
      throw error;
    }
    // The body is not needed; cancelling frees the connection for the next check.
    await response.body?.cancel();
    return { status: response.status, location: response.headers.get("location") };
  };
}
