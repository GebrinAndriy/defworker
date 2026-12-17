import { CHECK_FAILURES } from "@defworker/core";
import { sql } from "drizzle-orm";
import { check, foreignKey, index, integer, pgEnum, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

export const agencies = pgTable("agencies", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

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
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // Lets sites point at (agency, client) together, so a site cannot use another agency's client.
  (table) => [unique("clients_agency_id_id_unique").on(table.agencyId, table.id)],
);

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
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("sites_next_check_at_idx").on(table.nextCheckAt),
    foreignKey({ name: "sites_client_fk", columns: [table.agencyId, table.clientId], foreignColumns: [clients.agencyId, clients.id] }).onDelete("cascade"),
    unique("sites_agency_id_url_unique").on(table.agencyId, table.url),
    index("sites_client_id_idx").on(table.clientId),
  ],
);

export const checkOutcome = pgEnum("check_outcome", ["up", "down"]);
export const checkFailure = pgEnum("check_failure", CHECK_FAILURES);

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
