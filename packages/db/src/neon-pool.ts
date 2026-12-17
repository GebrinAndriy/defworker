import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import type { Database } from "./database";
import * as schema from "./schema";

// A WebSocket pool, unlike Neon's HTTP driver, supports transactions. In a Worker it must be
// created inside the handler and closed before the run ends.
export function createPooledDatabase(url: string): { db: Database; close: () => Promise<void> } {
  const pool = new Pool({ connectionString: url, max: 1 });
  return { db: drizzle({ client: pool, schema }), close: () => pool.end() };
}
