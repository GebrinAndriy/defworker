import { CHECK_FAILURES, NOTIFICATION_CHANNELS, NOTIFICATION_KINDS, SITE_STATUSES } from "@defworker/core";
import { sql } from "drizzle-orm";
import { bigint, boolean, check, foreignKey, index, integer, pgEnum, pgTable, primaryKey, smallint, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const agencies = pgTable("agencies", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  // At most one demo agency, so "Try the demo" always lands in the same place.
  uniqueIndex("agencies_one_demo").on(table.isDemo).where(sql`${table.isDemo}`),
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId), index("sessions_expires_at_idx").on(table.expiresAt)],
);

export const passwordResets = pgTable(
  "password_resets",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("password_resets_user_id_idx").on(table.userId), index("password_resets_expires_at_idx").on(table.expiresAt)],
);

export const memberRole = pgEnum("member_role", ["owner", "member"]);

export const agencyMembers = pgTable(
  "agency_members",
  {
    agencyId: uuid("agency_id")
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: memberRole("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.agencyId, table.userId] }), index("agency_members_user_id_idx").on(table.userId)],
);

export const pendingSignUps = pgTable(
  "pending_sign_ups",
  {
    tokenHash: text("token_hash").primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    agencyName: text("agency_name").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("pending_sign_ups_expires_at_idx").on(table.expiresAt)],
);

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agencyId: uuid("agency_id")
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    statusSlug: text("status_slug"),
    // Where the weekly report goes, set only once the address's owner confirmed it; null while reports are off.
    reportEmail: text("report_email"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Lets sites point at (agency, client) together, so a site cannot use another agency's client.
    unique("clients_agency_id_id_unique").on(table.agencyId, table.id),
    unique("clients_agency_id_status_slug_unique").on(table.agencyId, table.statusSlug),
  ],
);

export const checkFailure = pgEnum("check_failure", CHECK_FAILURES);
export const siteStatus = pgEnum("site_status", SITE_STATUSES);

export const sites = pgTable(
  "sites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agencyId: uuid("agency_id")
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").notNull(),
    name: text("name").notNull(),
    url: text("url").notNull(),
    checkIntervalSeconds: integer("check_interval_seconds").notNull(),
    nextCheckAt: timestamp("next_check_at", { withTimezone: true }).notNull().defaultNow(),
    status: siteStatus("status").notNull().default("up"),
    failingSince: timestamp("failing_since", { withTimezone: true }),
    recoveringSince: timestamp("recovering_since", { withTimezone: true }),
    failureCause: checkFailure("failure_cause"),
    certExpiresAt: timestamp("cert_expires_at", { withTimezone: true }),
    certCheckedAt: timestamp("cert_checked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("sites_next_check_at_idx").on(table.nextCheckAt),
    // The same rules as SiteState in core: each status carries exactly its own fields.
    check("sites_failing_since_matches_status", sql`(${table.status} = 'up') = (${table.failingSince} IS NULL)`),
    check("sites_failure_cause_matches_status", sql`(${table.status} = 'up') = (${table.failureCause} IS NULL)`),
    check("sites_recovering_fields_match_status", sql`(${table.status} = 'recovering') = (${table.recoveringSince} IS NOT NULL)`),
    foreignKey({ name: "sites_client_fk", columns: [table.agencyId, table.clientId], foreignColumns: [clients.agencyId, clients.id] }).onDelete("cascade"),
    unique("sites_agency_id_url_unique").on(table.agencyId, table.url),
    index("sites_client_id_idx").on(table.clientId),
  ],
);

export const checkOutcome = pgEnum("check_outcome", ["up", "down"]);

export const checks = pgTable(
  "checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "cascade" }),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
    outcome: checkOutcome("outcome").notNull(),
    failure: checkFailure("failure"),
    statusCode: integer("status_code"),
    responseMs: integer("response_ms").notNull(),
  },
  (table) => [
    index("checks_site_id_checked_at_idx").on(table.siteId, table.checkedAt.desc()),
    check("checks_failure_matches_outcome", sql`(${table.outcome} = 'up') = (${table.failure} IS NULL)`),
  ],
);

export const incidents = pgTable(
  "incidents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "cascade" }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    cause: checkFailure("cause").notNull(),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    acknowledgedBy: uuid("acknowledged_by").references(() => users.id, { onDelete: "set null" }),
  },
  (table) => [
    // At most one open incident per site, whatever the code does.
    uniqueIndex("incidents_one_open_per_site").on(table.siteId).where(sql`${table.resolvedAt} IS NULL`),
    index("incidents_site_id_started_at_idx").on(table.siteId, table.startedAt.desc()),
  ],
);

export const notificationKind = pgEnum("notification_kind", NOTIFICATION_KINDS);
export const notificationChannel = pgEnum("notification_channel", NOTIFICATION_CHANNELS);

// An outbox: rows are written in the same transaction as the incident and sent afterwards.
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // An incident alert points at its incident; a certificate alert at its site and the expiry date it warns about.
    incidentId: uuid("incident_id").references(() => incidents.id, { onDelete: "cascade" }),
    siteId: uuid("site_id").references(() => sites.id, { onDelete: "cascade" }),
    certExpiresAt: timestamp("cert_expires_at", { withTimezone: true }),
    kind: notificationKind("kind").notNull(),
    // The default keeps a Worker deployed before channels existed working until it is replaced.
    channel: notificationChannel("channel").notNull().default("email"),
    recipient: text("recipient").notNull(),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("notifications_once_per_recipient").on(table.incidentId, table.kind, table.channel, table.recipient),
    uniqueIndex("notifications_certificate_once").on(table.siteId, table.certExpiresAt, table.kind, table.channel, table.recipient).where(sql`${table.siteId} IS NOT NULL`),
    check("notifications_subject", sql`(${table.incidentId} IS NULL) = (${table.siteId} IS NOT NULL AND ${table.certExpiresAt} IS NOT NULL)`),
    index("notifications_pending_idx").on(table.nextAttemptAt).where(sql`${table.sentAt} IS NULL`),
  ],
);

export const telegramLinkTokens = pgTable(
  "telegram_link_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    agencyId: uuid("agency_id")
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("telegram_link_tokens_agency_id_idx").on(table.agencyId)],
);

export const telegramChats = pgTable(
  "telegram_chats",
  {
    agencyId: uuid("agency_id")
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    // Group chat ids pass 2^31, but stay well inside the safe range of a JS number.
    chatId: bigint("chat_id", { mode: "number" }).notNull(),
    title: text("title").notNull(),
    connectedAt: timestamp("connected_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.agencyId, table.chatId] })],
);

// One row: the next Telegram update to read. Its row lock keeps overlapping runs apart.
export const telegramBotState = pgTable(
  "telegram_bot_state",
  {
    id: smallint("id").primaryKey().default(1),
    nextUpdateId: bigint("next_update_id", { mode: "number" }).notNull().default(0),
  },
  (table) => [check("telegram_bot_state_single_row", sql`${table.id} = 1`)],
);

export const rateLimitHits = pgTable(
  "rate_limit_hits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    hits: integer("hits").notNull().default(1),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.key, table.windowStart] }), index("rate_limit_hits_expires_at_idx").on(table.expiresAt)],
);

// An address waiting for its owner to confirm weekly reports; one per client.
export const reportEmailConfirmations = pgTable(
  "report_email_confirmations",
  {
    tokenHash: text("token_hash").primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("report_email_confirmations_client_id_unique").on(table.clientId), index("report_email_confirmations_expires_at_idx").on(table.expiresAt)],
);

// One row per client and week: claimed before sending and stamped after, so a report goes out once.
export const reportDeliveries = pgTable(
  "report_deliveries",
  {
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    weekStart: timestamp("week_start", { withTimezone: true }).notNull(),
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (table) => [primaryKey({ columns: [table.clientId, table.weekStart] })],
);

// One row per weekly PageSpeed run; a failed run keeps empty figures so the site waits for next week.
export const speedResults = pgTable(
  "speed_results",
  {
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "cascade" }),
    measuredAt: timestamp("measured_at", { withTimezone: true }).notNull(),
    score: smallint("score"),
    lcpMs: integer("lcp_ms"),
  },
  (table) => [primaryKey({ columns: [table.siteId, table.measuredAt] })],
);
