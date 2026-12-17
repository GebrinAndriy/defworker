import { promises as dns } from "node:dns";
import { runCheckBatch, runHttpCheck } from "@defworker/core";
import { createCheckRepository } from "@defworker/db";
import { createPooledDatabase } from "@defworker/db/neon-pool";
import { createRequest } from "./http-request";
import { createResolveHost } from "./resolve-host";

interface CheckerEnv {
  DATABASE_URL: string;
}

// Free plan: 50 subrequests per run and 6 connections at once.
const BATCH = { batchSize: 10, concurrency: 6, subrequests: 50 };

export default {
  async scheduled(_controller, env, ctx) {
    if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not set; add it with `wrangler secret put DATABASE_URL`");

    const resolve = createResolveHost(dns);
    const request = createRequest(fetch);
    const { db, close } = createPooledDatabase(env.DATABASE_URL);
    try {
      const summary = await runCheckBatch(
        {
          checks: createCheckRepository(db),
          check: (url, budget) => runHttpCheck({ resolve, request, clock: () => Date.now(), budget }, url),
          now: () => new Date(),
        },
        BATCH,
      );
      console.log(JSON.stringify({ event: "check_batch", ...summary }));
    } finally {
      ctx.waitUntil(close());
    }
  },
} satisfies ExportedHandler<CheckerEnv>;
