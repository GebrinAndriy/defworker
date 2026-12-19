# DefWorker

Website monitoring for web agencies: every client site checked around the clock, alerts on Telegram
and email, a public status page per client and a weekly report the client gets on Monday.

A failed check is repeated a minute later, and only a second failure opens an incident and wakes
anyone up, so a hiccup at 3 in the morning stays a line in the log.

**Live:** [defworker.vercel.app](https://defworker.vercel.app) · press "Try the demo" for a read-only
agency with real checks, or sign up and add three sites of your own.

![The landing page](docs/screenshots/landing.png)

| The agency's dashboard | One site |
| --- | --- |
| ![Sites with the last 30 checks, SSL days, uptime and status](docs/screenshots/dashboard.png) | ![Response time, uptime, certificate, mobile speed and the outage timeline](docs/screenshots/site.png) |
| **A client's status page** | **A client's weekly report** |
| ![90 days of uptime per site and the outages in plain words](docs/screenshots/status.png) | ![Uptime, outages, response, speed and certificates for one week](docs/screenshots/report.png) |

## What it does

- **Uptime checks** every 5 minutes from a Cloudflare Worker. Sites go `up → suspected → down →
  recovering → up`; two failures in a row open an incident, two good checks close it.
- **Alerts** by email to everyone in the agency and to any Telegram chat or group connected from the
  dashboard: one when a site goes down, saying since when and why, and one when it is back.
- **SSL certificates** are read once a day; an alert goes out 14 days before expiry and again on expiry.
- **Mobile speed** from Google PageSpeed, once a week per site.
- **Status pages** at `/status/<agency>/<client>`: 90 days of uptime and the outages in plain words.
- **Weekly reports** per client: a printable page (save as PDF) and a Monday email to the client,
  with replies going to the agency.
- **Agency dashboard**: clients and sites, filters for down, unsteady and "SSL soon", search,
  acknowledging an incident, a free plan of 3 sites.
- **A shared demo agency** that anyone can open without an account; every write is refused.

## Stack

Next.js 16 (App Router, Server Actions), TypeScript, PostgreSQL on Neon with Drizzle, Zod,
Cloudflare Workers with a one-minute cron, Vercel with Vercel Cron, Resend, the Telegram Bot API,
Google PageSpeed Insights, Vitest with PGlite, GitHub Actions. npm workspaces, plain CSS.

## Running it locally

You need Node.js 22 and a Postgres database (a free [Neon](https://neon.tech) project is enough).

```bash
npm install
cp .env.example .env.local                    # DATABASE_URL, used by migrations
cp apps/web/.env.example apps/web/.env.local  # DATABASE_URL and RESEND_API_KEY at least
npm run db:migrate
npm run db:seed-demo                          # optional: the demo agency
npm run dev -w @defworker/web -- --port 3110
```

The checker runs separately with `npm run dev -w @defworker/checker`; it reads `DATABASE_URL`,
`RESEND_API_KEY` and `TELEGRAM_BOT_TOKEN` from `apps/checker/.dev.vars`.

| Command | |
| --- | --- |
| `npm test` | Unit and repository tests, no database or secrets needed |
| `npm run lint`, `npm run typecheck`, `npm run build` | What CI runs on every pull request |
| `npm run db:generate` | A new migration from `packages/db/src/schema.ts` |
| `npm run deploy -w @defworker/checker` | Deploys the Worker |

## How the code is laid out

```
packages/core/   the rules in plain TypeScript: site states, uptime, alerts, reports, plan limits
packages/db/     Drizzle schema, migrations and the repositories behind core's interfaces
packages/email/  the Resend client
apps/checker/    the Cloudflare Worker: claims due sites, checks them, sends queued alerts
apps/web/        the Next.js app: landing, dashboard, status pages, reports and the daily crons
```

`packages/core` never imports a database, a framework or `fetch`, and ESLint enforces it. It declares
what it needs (`SiteRepository`, `CheckRepository`, ...) and both apps pass in the Drizzle versions,
so the same rules run on Postgres in production and on small fakes in unit tests.

## Decisions worth knowing

The full notes, with the trade-offs, are in [docs/engineering-decisions.md](docs/engineering-decisions.md).
The ones that shaped the most code:

**Site status is a state machine in a pure function.** `nextSiteState` takes a state, a check result
and the time, and returns the new state and any event. The state is a discriminated union, and
`CHECK` constraints in Postgres hold the same rules, so an impossible combination neither compiles
nor saves.

**Checks claim their sites with one UPDATE.** Due sites are selected `FOR UPDATE SKIP LOCKED` and
moved forward in the same statement, so overlapping runs never check a site twice, and a crashed
run only delays a site by one interval.

**Every hop passes an SSRF check.** The checker follows redirects itself and checks the resolved
addresses on each hop, because a public site can redirect to an internal one.

**Alerts go through an outbox.** The notification rows are written in the same transaction that
opens or closes the incident, and sent afterwards. If Resend or Telegram is down, a later run sends
them, and a unique key keeps the queue free of duplicates.

**Uptime is an integer in basis points, measured in time from incidents.** Integers sum exactly and
round down, so one failure in 100,000 checks shows 99.99%, never 100%.

**Telegram connects without a webhook.** The Worker reads the bot's updates once a minute behind a
`SKIP LOCKED` cursor, and a one-time link token ties a chat to an agency. The dashboard notices the
new chat by asking whether its link was used.

**Repository tests run real Postgres in WASM.** PGlite runs every migration, so constraints, upserts
and locks are tested without Docker.

## What I'd do next

- A verified sending domain in Resend, so report emails reach clients from the agency's address.
- Repository tests against a real Postgres in CI too: PGlite accepts a few things the production
  driver does not.
- Web push, then an Android app, for alerts.
