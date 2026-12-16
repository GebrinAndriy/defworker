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
