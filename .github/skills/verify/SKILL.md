---
name: verify
description: Run PokeDrafter's quality gates — type check, Prettier/ESLint, Vitest and (off Windows) the production build — and fix what they report. Use before finishing any code change, before committing or opening a PR, or when asked to check, lint, test or build the project.
---

# Verify PokeDrafter

1. Make sure the public env vars exist; Vite validates them (`src/env.ts`) even for type checks
   and tests. If there is no `.env`, copy `.env.example` to `.env` — placeholder values are fine
   for everything except talking to the real database.

2. Run the gates from the repository root (CI runs the first three):

   ```bash
   npm run check    # svelte-kit sync + svelte-check (types, Svelte diagnostics)
   npm run lint     # prettier --check . && eslint .
   npm test         # vitest run
   ```

3. If `lint` reports Prettier differences, run `npm run format` (or
   `npx prettier --write <files>` to limit it to the files you changed), then re-run
   `npm run lint`. Fix ESLint errors in code; don't disable rules to silence them.

4. On Linux or macOS, also run `npm run build`. On Windows, `npm run build` finishes the Vite
   build and then fails with `EPERM` while `@sveltejs/adapter-vercel` creates symlinks. That is a
   Windows permission issue (fixed by enabling Developer Mode), not a code error: treat the build
   as passing if the output shows the client and server bundles were built before the adapter
   step, and say so in your summary.

5. If `npm run check` fails on missing or outdated database types, the schema changed without
   regenerating `src/lib/db/types.ts`; see the `add-migration` skill.

Report each gate's result; never claim a gate passed without running it.
