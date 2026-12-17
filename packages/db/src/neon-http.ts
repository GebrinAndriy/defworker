import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import type { Database } from "./database";
import * as schema from "./schema";

// One HTTPS request per query and no open sockets: fits a Worker that runs for a few seconds a minute.
// Transactions are not available over HTTP, so only single-statement repositories may use it.
export function createHttpDatabase(url: string): Database {
  return drizzle({ client: neon(url), schema });
}
