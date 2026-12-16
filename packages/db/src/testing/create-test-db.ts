import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Database } from "../database";
import * as schema from "../schema";

const migrationsFolder = fileURLToPath(new URL("../../drizzle", import.meta.url));

let template: Promise<PGlite> | undefined;

// Migrated once per test file; every test gets a clone, which is far cheaper than running every migration again.
function migratedTemplate(): Promise<PGlite> {
  template ??= (async () => {
    const client = new PGlite();
    await migrate(drizzle(client, { schema }), { migrationsFolder });
    return client;
  })();
  return template;
}

// Real Postgres compiled to WASM: tests run the actual migrations without Docker or secrets.
export async function createTestDb(): Promise<{ db: Database; close: () => Promise<void> }> {
  // clone() is typed as the interface, but it returns a full PGlite instance.
  const client = (await (await migratedTemplate()).clone()) as PGlite;
  return { db: drizzle(client, { schema }), close: () => client.close() };
}
