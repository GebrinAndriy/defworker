import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Same `@/` alias as apps/web/tsconfig.json, so web modules load under test as they do in Next.
  resolve: { alias: [{ find: /^@\//, replacement: fileURLToPath(new URL("./apps/web/", import.meta.url)) }] },
  test: {
    environment: "node",
    include: ["packages/*/src/**/*.test.ts", "apps/*/{app,lib,src}/**/*.test.ts"],
    // The first hook in a database test file starts Postgres in WASM and migrates it; under parallel load that passes 10s.
    hookTimeout: 30_000,
  },
});
