import { promises as dns } from "node:dns";
import { deliverNotifications, readTelegramInbox, runCheckBatch, runHttpCheck, type Senders } from "@defworker/core";
import { createCheckRepository, createNotificationRepository, createTelegramInbox } from "@defworker/db";
import { createPooledDatabase } from "@defworker/db/neon-pool";
import { sendWithResend } from "@defworker/email";
import { createRequest } from "./http-request";
import { createResolveHost } from "./resolve-host";
import { createTelegramApi, sha256Hex } from "./telegram-api";

interface CheckerEnv {
  DATABASE_URL: string;
  RESEND_API_KEY?: string;
  TELEGRAM_BOT_TOKEN?: string;
  EMAIL_FROM: string;
}

// Free plan: 50 subrequests per run and 6 connections at once. Alerts (email or Telegram) get 5;
// the bot inbox gets one read plus a reply to each update it reads.
const ALERTS_PER_RUN = 5;
const TELEGRAM_UPDATES_PER_RUN = 4;
const BATCH = { batchSize: 10, concurrency: 6, subrequests: 50 - ALERTS_PER_RUN - (1 + TELEGRAM_UPDATES_PER_RUN) };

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
      const telegram = env.TELEGRAM_BOT_TOKEN ? createTelegramApi(fetch, env.TELEGRAM_BOT_TOKEN, TELEGRAM_UPDATES_PER_RUN) : null;
      // A channel without its secret is left out, and its alerts wait in the queue until it is set.
      const senders: Senders = {
        ...(apiKey ? { email: (message) => sendWithResend(apiKey, env.EMAIL_FROM, message) } : {}),
        ...(telegram ? { telegram: (chatId, text) => telegram.sendMessage(Number(chatId), text) } : {}),
      };
      const alerts = await deliverNotifications({ notifications: createNotificationRepository(db), senders, now: () => new Date() }, ALERTS_PER_RUN);
      console.log(JSON.stringify({ event: "alert_batch", channels: Object.keys(senders), ...alerts }));

      if (telegram) {
        const replies = await readTelegramInbox({ inbox: createTelegramInbox(db), fetchUpdates: telegram.getUpdates, hashToken: sha256Hex, now: () => new Date() });
        // Sent after the links are saved: a lost reply is better than a chat told it is connected when it is not.
        for (const reply of replies ?? []) await telegram.sendMessage(reply.chatId, reply.text);
        console.log(JSON.stringify({ event: "telegram_inbox", replies: replies?.length ?? null }));
      }
    } finally {
      ctx.waitUntil(close());
    }
  },
} satisfies ExportedHandler<CheckerEnv>;
