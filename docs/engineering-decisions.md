# Engineering decisions

## Monorepo with npm workspaces
The web app (Vercel), the checker (Cloudflare Worker) and a future mobile shell share the same
rules: when a site counts as down, how uptime is computed, what a plan allows. They live once in
`packages/core` and every app imports them. npm workspaces are enough for this size; Turborepo or
Nx would add caching we do not need yet.

## `packages/core` ships TypeScript source, not a build
Each consumer (Next.js, Wrangler, Vitest) already compiles TypeScript, so the package points
`exports` at `src/index.ts`. There is no build step to forget and no stale `dist/` to debug.
`tsc --build` still type-checks it through project references.

## Uptime is an integer in basis points
10 000 means 100%. Integers compare and sum exactly, and the value is rounded down, so a site
with one failed check in 100 000 shows 99.99%, never 100%. Formatting to a string happens only
at the edge.

## Repositories behind interfaces in `packages/core`
`packages/core` declares what it needs (`AgencyRepository`) and `packages/db` implements it with
Drizzle. Domain code never imports Drizzle, so it can be tested with a fake and the storage can
change without touching the rules. This is the Repository pattern; the interface sits with the
code that uses it, not with the database.

## A unique constraint decides, not a pre-check
Creating an agency inserts with `ON CONFLICT DO NOTHING` and treats "no row returned" as a taken
slug. A "check, then insert" lets two sign-ups for the same slug both pass the check; the database
constraint is the only place that sees both at once.

## Tests run on PGlite, real Postgres in WebAssembly
Repository tests apply the same migration files that run on Neon, so a broken migration fails in
CI. The database is migrated once per test file and cloned for every test: each test starts empty
without paying for the migrations again. No Docker and no secrets in CI.

## Each app picks its own driver
`packages/db` exposes a driver-agnostic `Database` type. The web app on Vercel and the checker on
Cloudflare Workers have different connection limits, so each creates its own Drizzle client when
it is added; repositories work with either.

## CI fails when the schema changes without a migration
CI runs `drizzle-kit generate` and fails if it produces a new or changed file. A schema edit that
was never turned into a migration would otherwise only break on the next deploy.

## ESLint 9, not 10
`eslint-config-next` pulls in the React, import and accessibility plugins, and they declare support
up to ESLint 9. ESLint 10 installs, but nothing guarantees those rules still run correctly on it.
The repo moves to 10 when the Next.js config does.

## The web app imports workspace packages as TypeScript source
Turbopack compiles workspace packages itself, so `apps/web` needs no `transpilePackages` entry and
`packages/core` still needs no build step. `npm run typecheck` runs `next typegen` first, so the
typed route helpers (`LayoutProps`, `PageProps`) exist before `tsc` checks the app.

## Accounts: scrypt hashes and database sessions
Passwords are hashed with scrypt from `node:crypto` (no native dependency), with a random salt
and the cost parameters stored in each hash, so the cost can rise later without a migration.
Sign-in runs the hasher even for an unknown email, so the response time does not reveal which
emails have accounts. Sessions live in Postgres, not in a signed cookie: signing out or a password
change can end a session on the server. The cookie holds a random 256-bit token; the table keeps
only its SHA-256, so a leaked table cannot be replayed as cookies. Deleting a user deletes the
user's sessions through the foreign key.

## Sign-up waits for the email link
A sign-up is kept in `pending_sign_ups` and no account exists until the link in the email is
opened, so nobody can register an address they cannot read. The page answers the same way whether
or not the email already has an account; an existing owner gets a "you already have an account"
email instead of a link. The link works once: it is consumed with `DELETE ... RETURNING`, so two
clicks cannot both create an account. It expires after 24 hours.

## The owner account is created in one transaction
Confirming a sign-up creates the user, the agency and the owner row in `agency_members` together.
If any insert fails, none of them stays, so there is never a user without an agency. The agency
address is made from its name (`Harbour & Co` becomes `harbour-and-co`); if another agency took it
while the email was unread, a short random ending is added instead of failing the sign-up.

## The email link opens a page with a button
The link in the sign-up email opens a page, and the account is created only when the button on it
is pressed. Mail scanners and link previews open links on their own; if opening the link created
the account, a scanner could use up the one-time link before the person sees it. The page also
sends no referrer, so the token does not leak to other sites.

## Password reset by an emailed link
"Forgot password?" emails a one-hour link to the account's address. Like sessions, only the token's
hash is stored, in `password_resets`. An unknown address gets no email at all, and the page shows the
same answer either way, so the form neither reveals who has an account nor mails strangers; a failed
send is only logged for the same reason. Each request is limited per IP and per address. The link
opens a page with a password field, so a mail scanner that opens it uses nothing up.

Using a link deletes every reset link of that user, and the new password is saved in one transaction
with deleting all of the user's sessions: whoever had the old password is signed out everywhere.
Changing the password from the dashboard needs the current one, is limited per user like sign-in,
ends every session the same way and then starts a fresh one for the device that made the change.

## A report address is confirmed by its owner
The weekly report goes to the agency's client, an address the agency types in. Without a check, any
account could make DefWorker email a stranger every week, and the complaints would land on our sending
domain. So saving an address only emails it a link; the address is stored as the client's report email
when its owner presses the button on the page behind the link. Until then it waits in
`report_email_confirmations`, one per client, a newer address replacing the older one, and the
link expires in seven days. The delivery code did not change: it still reads `clients.report_email`,
which now only ever holds confirmed addresses. Saves are limited per agency and per address, since
each one can send a confirmation email. Turning the email off needs no confirmation.

## Clients have a limit and can be deleted
A client is created with its first site, and deleting the site kept the client, so the site limit
alone let an account pile up clients without end. The free plan now covers three clients as well,
counted in the same transaction and under the same agency lock as the sites, so two parallel adds
cannot pass it. A client can be deleted from the dashboard after a confirmation; the database
cascade removes its sites with their history, its status page settings and its report address.

Adding a site is also limited to 20 tries an hour per agency: each try resolves the domain in DNS,
which a script could otherwise loop.

## Each app keeps its own env file
The web app reads `apps/web/.env.local`, as Next.js expects, and the database scripts read the root
`.env.local`. Variables are checked with Zod the first time they are needed, not at import, so
`next build` and the tests run without real secrets. The database client turns off prepared
statements because Neon's connection pooler does not support them.

## Session cookie and page protection
The browser gets a random token in an `httpOnly`, `SameSite=Lax` cookie, named with the `__Host-`
prefix in production so it is always `Secure` and tied to this host. The database stores only the
token's hash. Signing out deletes the row, so a copied cookie stops working at once. Every protected
page calls `requireAccount()`, which checks the session in the database; there is no Proxy check,
because a cookie that only looks present proves nothing. Server Actions already refuse requests
from other origins, which covers CSRF for the forms.

## Sites belong to a client, and the database checks the agency
An agency has clients, and every site belongs to one client. A site stores its agency too, and its
foreign key points at `(agency_id, id)` in `clients`, so the database itself refuses a site that
uses another agency's client. Code checks this as well; the key catches any path that forgets.

## The site limit is checked under a lock
The free plan allows 3 sites. Counting and then inserting is not enough: two requests at once would
both count 2 and both insert. Adding a site locks the agency's row (`SELECT ... FOR UPDATE`) first,
so a second add for the same agency waits until the first commits and then counts again.

## Site URLs are normalized before they are stored
`northlane.studio`, `https://Northlane.Studio/` and `https://northlane.studio/#top` are the same
site, so URLs get a scheme, a lower-case host and no fragment before they are saved; the unique key
on `(agency_id, url)` then catches duplicates. Only http and https are allowed, and URLs with a
login inside are refused. Whether an address is safe to fetch is a separate rule (the SSRF guard).

## ESLint keeps the core package pure
`packages/core` runs in Node and in Cloudflare Workers, and is tested without mocks. It gets Node's
types only for web-standard globals such as `URL`; an ESLint rule refuses `node:*`, framework and
database imports there, and `process`, `fetch`, `Date.now()` and `Math.random()`. Time and random
values come in as arguments, so tests choose them.

## Every Server Action checks the session again
The dashboard only shows its forms to signed-in users, but a Server Action is a public endpoint
that anyone can call with any form data. Each action therefore calls `requireAccount()` itself and
takes the agency from the session, never from the form. Removing a site deletes by both site id
and agency id, so an id from another agency removes nothing.

## SSRF guard: check the addresses, not the name
DefWorker fetches URLs that customers type in, which is exactly what an attacker wants: a URL like
`http://169.254.169.254/` would make our server read cloud metadata. `checkFetchTarget` in core
refuses anything that is not a public address:
- IP literals are classified directly. The WHATWG URL parser first turns tricks such as
  `2130706433` or `0x7f.0.0.1` into `127.0.0.1`, so they cannot slip past.
- Names ending in `localhost`, `.local`, `.internal` or `.home.arpa` are refused without DNS.
- Other names are resolved, and every returned address must be public. One private record among
  public ones is enough to refuse, and `localtest.me`, a public name for `127.0.0.1`, is refused.
- Only ports 80, 443, 8080 and 8443 are allowed, so a public host's SSH or Redis is out of reach.

The blocked ranges follow the IANA special-purpose registries, IPv4-mapped and NAT64 IPv6 addresses
are judged by the IPv4 address inside them, and for IPv6 only global unicast (`2000::/3`) counts.
The DNS lookup is passed in as a function, so core stays pure and the tests use a fake resolver.

The check also runs when a site is added, so the form can explain the problem. It does not end the
job: DNS can change after that (rebinding), so whatever fetches the URL must check again, connect
only to the returned addresses and check every redirect.

## Checks claim their sites with one UPDATE
Each site has a `next_check_at`. A checker run claims the sites that are due with a single
statement: it selects them `FOR UPDATE SKIP LOCKED` and moves their `next_check_at` forward by the
site's interval. If two runs overlap, the second skips the rows the first holds, so no site is
checked twice, and a run that crashes only delays a site by one interval. Being one statement, it
also works over Neon's HTTP driver, which has no long transactions.

## The HTTP check follows redirects itself
The check asks the HTTP client not to follow redirects and follows up to 5 itself, running the SSRF
check on every hop, because a public site can redirect to an internal address. 2xx and 3xx answers
count as up, 4xx and 5xx as down. A timeout and a refused connection are recorded as different
failures, since they mean different things to the agency.

## Results keep their reason, and the database checks it
A down result always has a reason and an up result never has one; a `CHECK` constraint enforces
this. The list of reasons lives in core and the database enum is built from it, so the two cannot
drift apart.

## The checker runs as a Cloudflare Worker on a one-minute cron
`apps/checker` claims up to 10 due sites a minute and checks 6 at a time. The free plan allows
50 subrequests per run, and DNS lookups, requests and database queries all count, so the run keeps
its own budget: each hop costs 3 (A and AAAA lookups and the request), and a site the budget cannot
cover is skipped, not recorded as down. Going over the limit would otherwise surface as a fetch
error, which would look like an outage. With a 5-minute interval this covers about 50 sites; the
paid plan lifts the limit when needed.

The Worker talks to Neon through a one-connection WebSocket pool (`@defworker/db/neon-pool`),
opened at the start of a run and closed at the end. Neon's HTTP driver would be simpler, but it
has no transactions, and saving a batch needs one. Each driver has its own package entry, so the
web app's `postgres` client never ends up in the Worker bundle.

Workers `fetch` cannot be told which IP to connect to, so the SSRF check alone cannot stop DNS
rebinding there. Cloudflare closes that gap: deployed Workers refuse private, loopback and
link-local targets, both as IP literals and as names that resolve to them. Our check still runs
first, on every hop, so the result says why a site was refused. The Worker has no public URL.

## Site status is a small state machine
Every check moves a site through `up -> suspected -> down -> recovering -> up`. One failed check
only makes a site suspected and brings its next check forward to a minute; a second failure opens
an incident, dated from the first failure. Recovery mirrors it: two good checks in a row close the
incident, dated from the first good one. One slow answer does not wake anyone up, and one lucky
answer in the middle of an outage does not end it.

`nextSiteState` in core is a pure function from (state, check result, time) to (new state, event,
recheck soon), so every path is a plain unit test. The state is a discriminated union: each status
carries exactly the fields it needs (`recovering` keeps the incident start and its own start), so
an impossible combination does not compile.

## The database holds the same rules
`CHECK` constraints mirror the union: an `up` site has no failure time or cause, every other status
has both, and only `recovering` has a recovery time. A partial unique index allows one open
incident per site. A run saves its check results, the new statuses and incident changes in one
transaction, so a crash leaves either all of them or none.

## Incident emails go through an outbox
The emails for an incident are written to a `notifications` table in the same transaction that
opens or closes the incident, and sent afterwards by the same run. If Resend is down or the run
dies between saving and sending, the row is still there and a later run sends it; the email is
never lost, and never sent for an incident that was rolled back.

A run claims pending rows with `FOR UPDATE SKIP LOCKED` and pushes their next attempt 10 minutes
ahead, so a row is not sent twice by overlapping runs, and a failed or lost send is retried after
the lease runs out, up to 5 attempts. A send that succeeds but is not marked (the run dies in
between) is sent again: at-least-once, which is the right side to err on for an outage alert.
A unique key on (incident, kind, recipient) keeps the queue itself free of duplicates.

Every member of the agency gets the email; per-person settings can come later. The Resend client
lives in `packages/email`, shared by the web app (sign-up) and the Worker. A run keeps 5 of its
50 subrequests for emails.

## Uptime is measured in time, from incidents
Uptime is the share of the last 30 days not covered by an incident, counted from when the site was
added, rounded down so a minute of downtime never shows as 100%. Counting passed checks instead
would be skewed twice: a suspected site is checked every minute instead of every five, so a short
blip weighs five times more, and a single failed check that the next one cleared would count as
downtime although no incident was ever opened. Incidents are already the confirmed record of when
a site was down, so uptime reads from them and the `checks` table is not scanned at all.

The latest check per site comes from one `DISTINCT ON (site_id)` query that walks the existing
`(site_id, checked_at desc)` index.

## Telegram chats connect without a webhook
A Telegram bot learns about new messages either by a webhook, which needs a public HTTPS endpoint,
or by polling `getUpdates`. The checker already runs every minute, so it polls: one subrequest per
run, no public endpoint, nothing to secure against forged webhook calls. The cost is up to a
minute of delay before a chat is confirmed, which is fine for a one-time setup step.

Connecting a chat works like the sign-up email link. The dashboard makes a one-time token, keeps
only its SHA-256 hash, and shows `t.me/<bot>?start=<token>` (or `startgroup` for a team chat).
The Worker reads `/start <token>`, hashes it the same way, and links the chat to the agency. The
token is deleted on first use, expired or not, so a link connects at most one chat. A bare `/start`
(someone who found the bot by search) gets a reply that explains how to connect.

The update cursor lives in a one-row table. A run holds that row with `FOR UPDATE SKIP LOCKED`
while it reads updates and links chats, so two overlapping runs never handle the same update, and
a failed run moves neither the cursor nor the token: the next run tries the same update again.
Replies go out after the commit, so nobody is told a chat is connected when it is not.

## Telegram alerts share the email outbox
A notification row now has a channel, `email` or `telegram`, and the recipient is an address or a
chat id. The incident transaction queues one row per agency member and one per connected chat; the
same claim, lease, retry and at-least-once rules apply to both. A run claims only the channels it
has a secret for, so if the bot token is missing, Telegram rows wait in the queue instead of using
up their attempts. Five alerts per run share the subrequest budget across both channels.

The new `channel` column keeps a database default of `email`. The migration runs before the new
Worker is deployed, and the Worker still running then inserts rows without a channel; without the
default, its first incident would fail the whole check transaction. New code always sets the
channel itself.

## The web app runs next to the database
Neon is in AWS `eu-central-1` (Frankfurt), so `apps/web/vercel.json` pins Vercel functions to
`fra1`. A dashboard load makes several queries in a row, and each one crossing the Atlantic from
the default `iad1` would add about 90 ms. The web app connects through Neon's pooled endpoint
(PgBouncer), so many short-lived function instances do not run out of Postgres connections.

## A shared, read-only demo agency
Sign-up needs a confirmed email, and until a domain is verified in Resend only the owner's address
receives mail, so a visitor could not try the app at all. "Try the demo" instead starts a normal
session for the user of the one agency marked `is_demo` (a partial unique index allows only one).
There is no demo password: the stored hash matches nothing, so the account opens only through the
button.

Everyone shares that agency, so it is read-only: the dashboard hides the forms, and every server
action refuses changes for a demo account on its own, because actions can be called without the
page. The demo sites are real public addresses, so the checker keeps the data live; one of them
answers 200 or 503 at random, so incidents open and close on their own. The demo agency gets no
alerts, as nobody is behind its addresses.

A demo session does not count as being signed in. The sign-in page sends only a real account on to
the dashboard, so someone who looked around the demo can still reach the form, and signing in
deletes the demo session's row before the new one starts instead of leaving it until it expires.

`npm run db:seed-demo` creates it once with a month of past incidents and does nothing on a second
run, so it is safe to run against any database.

## The site board: one query for the check history, one client component for the interaction
Each row shows the site's last 30 checks. They come from one query with a lateral join: for every
site of the agency, Postgres reads its newest 30 rows straight from the `(site_id, checked_at desc)`
index, so the cost stays the same however long the check history grows.

The page stays a server component that loads everything; the table, its filters, the search, the
incident timer and the site drawer are one client component, because they react to clicks without
another round trip. Dates and causes are turned into text on the server, so the client bundle does
not carry the formatting code.

## The landing page promises only what works
The landing page follows the design prototype section by section, but every claim matches the
product as it is: the check interval and the free plan limit come from the same constants the app
uses, and features that are designed but not built yet (web push and an Android app) are marked
"soon" instead of being described as available.

## Acknowledging an incident
Anyone in the agency can mark an open incident as taken, and the dashboard then shows who did it and
when. It only records ownership: DefWorker sends one alert when a site goes down and one when it is
back, so there are no repeated alerts to silence yet. The update is one statement that also checks
the incident is open, not yet acknowledged and on one of the agency's own sites, so two people
clicking at once leave the first name in place.

## Certificate checks run on Vercel, not in the Worker
A Cloudflare Worker's `fetch` does not expose the server's certificate, so the expiry date is read by
a Node function on Vercel that opens a TLS connection and reads `valid_to`. Vercel Cron calls it once
a day with a bearer secret (`CRON_SECRET`); the route refuses every call while the secret is unset.
Each run checks https sites not checked in the last 20 hours, ten at a time, and connects only to an
address that passed the same public-address check as the uptime checks. A certificate that could not
be read is stored as unknown and tried again the next day. The dashboard shows the days left and a "SSL soon" filter for anything within 14 days.

## Rate limits on sign-in, sign-up and the demo
Each attempt adds one hit to a fixed-window counter in Postgres: one upsert per key, so parallel
requests cannot both read the old count, and expired windows are deleted on the next hit. Vercel
functions keep no shared memory, and Postgres is already there, so no Redis is needed at this scale.
Sign-in is limited per IP (20 per 15 minutes) and per email (8), which stops guessing one password
from many addresses. Sign-up is limited per IP (5 an hour) and per email (3), because each attempt
sends an email to whatever address was typed. The demo is limited per IP (10 sessions an hour).
Keys hold a SHA-256 hash of the IP or email, never the value. A fixed window can let up to twice the
limit through around a window edge; that is accepted for the simplicity of one row per key.

## Old data is deleted once a day
A second Vercel Cron call, at 03:00 UTC, runs the retention rules from `packages/core/src/retention.ts`
and returns how many rows of each kind it deleted. Expired sessions, sign-up links and Telegram links
go as soon as they expire. Checks are kept for 30 days: the dashboard shows only the last 30, outages
and uptime are read from incidents, and a month leaves room for weekly reports. Sent or failed alerts
are kept for 30 days. Resolved incidents are kept for 400 days, which covers the 90-day status pages
and a year of history; an open incident is never deleted. Checks are deleted 5,000 at a time, at most
20 batches a run, so one run never holds a long lock and anything left over goes the next night.
There is no index on `checks.checked_at` alone: a daily scan of a 30-day table is cheaper than one
more index updated on every check.

## Certificate alerts go through the same outbox as incident alerts
When the daily check finds a certificate within 14 days of expiry, or expired, it queues a
notification for every member and Telegram chat of the agency, and the Worker sends it like any
incident alert, with the same retries. A notification now points either at an incident or at a site
plus the expiry date it warns about; a check constraint keeps exactly one of the two. A unique index
on site, expiry date, kind, channel and recipient makes the daily re-check a no-op once the alert is
queued, so each certificate gets one "expires soon" and one "expired" alert, and a renewed
certificate, with a new date, starts again. Alerts are deleted after 30 days, so a certificate left
expired for a month is reported again: a monthly reminder, not a flood.

## Weekly reports are a printable page, not a generated PDF
A report covers one finished week, Monday to Monday in UTC, so it reads the same whenever it is
opened. Uptime comes from incidents and is weighted by how long each site was watched, so a site
added on Friday counts for three days; outages that cross the week's edges count only their part
inside it. Response time is the mean of the week's successful checks, so it exists only for the last
30 days, while uptime and outages go back as far as the 12 weeks the page offers. The PDF is the
browser's own "Save as PDF" with a print stylesheet: no PDF library on the server, and the page and
the PDF cannot drift apart.

## Report emails are sent by a daily cron with a delivery log
Each client can have one report address. Vercel Cron calls `/api/cron/reports` every morning at
07:00 UTC; it sends last week's report to every client with an address whose report is not marked
sent, so Monday sends them and the other days retry any that failed. A `report_deliveries` row per
client and week is claimed before sending and stamped after: a second run skips a fresh claim, and a
claim older than an hour without a stamp, from a run that died mid-send, is taken over. A failed send
can therefore be retried, and a report is sent at most once unless a run dies between Resend
accepting the email and the stamp. The email is plain text from the app's address with Reply-To set
to the agency owner, so a client's answer reaches the agency. Clients of the demo agency get nothing.

## Speed is measured weekly through Google PageSpeed, from a daily cron
Each site gets one mobile PageSpeed run a week; the Lighthouse score and the largest contentful paint
are stored in `speed_results`, one row per run, so the drawer can show the change over 12 weeks and a
report can use the score measured before its week ended. Vercel Cron calls `/api/cron/speed` daily
at 05:00 UTC and runs the 10 sites waiting longest in parallel: a run takes 10 to 30 seconds and the
function has 60, so one round fits and the other sites get their turn on later days, which covers
70 sites a week. Errors are split by what they say: a 400 or 500 means Lighthouse could not load the
site, which is stored as a run without figures so the site waits a week; a quota error, a refused
key or a timeout says nothing about the site, so nothing is stored and the site is tried the next
day. Without `PAGESPEED_API_KEY` the cron does nothing, because Google's anonymous quota is shared by
all callers and is used up most of the time. Runs older than 180 days are deleted by the cleanup cron.

## Dates in raw SQL are sent as ISO strings
Drizzle encodes a `Date` only when it is compared with a typed column. Inside a `sql` template, or
against an aggregate such as `max(measured_at)`, the `Date` reaches the driver as it is: PGlite in
the tests accepts it, but postgres-js in production refuses it. Such comparisons therefore pass
`date.toISOString()`, which Postgres reads as a timestamp, so the tests and production take the same
path.

## A site is added in a dialog, with its client in the same step
"Add site" opens a native `<dialog>`, which brings focus trapping, Escape and the backdrop without a
library. The client picker ends with "New client…", so a first site needs one form instead of a
client form followed by a site form. The new client is inserted in the same transaction as the
site: when the site is refused (address taken, plan limit), the transaction rolls back and no empty
client is left behind. The form is submitted from `onSubmit` rather than as a form `action`, because
React resets an action form after every submit, which would clear the fields after an error.

## The dashboard notices a new Telegram chat by polling its link
The bot reads Telegram from the Worker once a minute, so the web app never hears about a new chat
directly. While a connect link is open, the page asks every 4 seconds whether that link still
exists; connecting a chat deletes it, and the first answer that it is gone re-renders the dashboard
with the new chat. The page sends the token's hash, never the token: the hash can only tell whether
the link was used and cannot connect a chat. Polling stops when the link expires after 15 minutes.

## The site header is liquid glass, as a progressive enhancement
The header floats as a glass pill that bends the page behind its rim, adapted from the MIT-licensed
[liquid-glass](https://github.com/deepika-builds/liquid-glass) into a typed module instead of a
global script. The bend is an SVG displacement filter applied through `backdrop-filter`, which only
Chromium supports; every other browser keeps the CSS frosted blur the bar has anyway, so nothing
depends on the effect. The lens is softer than the library's defaults, because a 60px bar with
links on it smears with a card-strength bulge.

## The header lens glides between links, and a repeated section link scrolls again
A glass drop slides under the hovered link with a slight overshoot and pokes past the bar's edges,
so the bar seems to swell where the pointer is; one element moved with `transform` rather than a
hover style per link, which is what makes it glide instead of jump. The links are `next/link`, and
Next ignores a link to the URL it is already on, so a second click on "Features" did nothing once
the address ended in `#features`. The first click stays with Next; only that repeat is handled by
scrolling to the section. Updating the hash through `history.replaceState` was tried and dropped:
Next reacts to it and resets the scroll.

## The hero photo
The hero background is "Curved white architectural facade" by Kimon Maritz, from Unsplash under the
Unsplash License (free for commercial use, no attribution required). It is served from `public/` as
a 2400px WebP of about 150 KB, preloaded because a CSS background is found late, and mirrored so the
architecture sits behind the product shot while the text keeps a plain wall behind it.

## The alerts section shows the bot's real messages
The landing page's alerts section used to be a hub diagram. It now shows a Telegram chat and an email
worded like the messages `incident-telegram.ts` and `incident-email.ts` actually send, so the page
cannot promise something the bot does not do; the old copy said each alert names the client, which
it never did. The coloured dots stand in for the bot's emoji, and the three messages arrive in one
nine-second sequence that pauses off screen. Under reduced motion they are simply all there.

## The night section and the closing panel use photos too
The teal "Sleep through false alarms" section sits on "A tall building with a sky in the background"
by Uran Wang (Unsplash License), a 1920px WebP of about 205 KB under a teal overlay that keeps the
white text above 4.5:1. The closing call to action reuses the hero photo, cropped lower, so the page
ends on the image it opens with and loads no third photo.
