import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { Database } from "./database";
import * as schema from "./schema";

// Neon's pooler runs PgBouncer in transaction mode, which does not support prepared statements.
export function createDatabase(url: string): Database {
  return drizzle(postgres(url, { max: 5, prepare: false }), { schema });
}
