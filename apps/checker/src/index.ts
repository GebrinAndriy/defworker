import { promises as dns } from "node:dns";
import { deliverNotifications, runCheckBatch, runHttpCheck } from "@defworker/core";
import { createCheckRepository, createNotificationRepository } from "@defworker/db";
import { createPooledDatabase } from "@defworker/db/neon-pool";
import { sendWithResend } from "@defworker/email";
import { createRequest } from "./http-request";
import { createResolveHost } from "./resolve-host";

interface CheckerEnv {
  DATABASE_URL: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM: string;
}

// Free plan: 50 subrequests per run and 6 connections at once; 5 are kept for emails.
const EMAILS_PER_RUN = 5;
const BATCH = { batchSize: 10, concurrency: 6, subrequests: 50 - EMAILS_PER_RUN };

export default {
  async scheduled(_controller, env, ctx) {
    if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not set; add it with `wrangler secret put DATABASE_URL`");

    const resolve = createResolveHost(dns);
    const request = createRequest(fetch);
    const { db, close } = createPooledDatabase(env.DATABASE_URL);
    try {
      const checks = await runCheckBatch(
        {
          checks: createCheckRepository(db),
          check: (url, budget) => runHttpCheck({ resolve, request, clock: () => Date.now(), budget }, url),
          now: () => new Date(),
        },
        BATCH,
      );
      console.log(JSON.stringify({ event: "check_batch", ...checks }));

      const apiKey = env.RESEND_API_KEY;
      if (!apiKey) {
        console.warn(JSON.stringify({ event: "emails_skipped", reason: "RESEND_API_KEY is not set" }));
        return;
      }
      const emails = await deliverNotifications(
        {
          notifications: createNotificationRepository(db),
          send: (message) => sendWithResend(apiKey, env.EMAIL_FROM, message),
          now: () => new Date(),
        },
        EMAILS_PER_RUN,
      );
      console.log(JSON.stringify({ event: "email_batch", ...emails }));
    } finally {
      ctx.waitUntil(close());
    }
  },
} satisfies ExportedHandler<CheckerEnv>;
