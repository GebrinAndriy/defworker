import "server-only";
import type { Database } from "@defworker/db";
import { createDatabase } from "@defworker/db/postgres";
import { getServerEnv } from "./env";

const globalForDb = globalThis as unknown as { db?: Database };

// One pool per process: the dev server reloads modules on every edit and would otherwise leak connections.
export function getDb(): Database {
  globalForDb.db ??= createDatabase(getServerEnv().DATABASE_URL);
  return globalForDb.db;
}
