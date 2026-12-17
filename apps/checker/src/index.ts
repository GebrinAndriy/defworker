import { promises as dns } from "node:dns";
import { runCheckBatch, runHttpCheck } from "@defworker/core";
import { createCheckRepository } from "@defworker/db";
import { createHttpDatabase } from "@defworker/db/neon-http";
import { createRequest } from "./http-request";
import { createResolveHost } from "./resolve-host";

interface CheckerEnv {
  DATABASE_URL: string;
}

// Free plan: 50 subrequests per run and 6 connections at once.
const BATCH = { batchSize: 10, concurrency: 6, subrequests: 50 };

export default {
  async scheduled(_controller, env) {
    if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not set; add it with `wrangler secret put DATABASE_URL`");

    const resolve = createResolveHost(dns);
    const request = createRequest(fetch);
    const summary = await runCheckBatch(
      {
        checks: createCheckRepository(createHttpDatabase(env.DATABASE_URL)),
        check: (url, budget) => runHttpCheck({ resolve, request, clock: () => Date.now(), budget }, url),
        now: () => new Date(),
      },
      BATCH,
    );
    console.log(JSON.stringify({ event: "check_batch", ...summary }));
  },
} satisfies ExportedHandler<CheckerEnv>;
