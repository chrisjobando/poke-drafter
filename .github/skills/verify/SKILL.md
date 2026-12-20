---
name: verify
description: Run PokeDrafter's quality gates — type check, Prettier/ESLint, Vitest, Playwright and (off Windows) the production build — and fix what they report. Use before finishing any code change, before committing or opening a PR, or when asked to check, lint, test or build the project.
---

# Verify PokeDrafter

1. Make sure the public env vars exist; Vite validates them (`src/env.ts`) even for type checks
   and tests. If there is no `.env`, copy `.env.example` to `.env` — placeholder values are fine
   for everything except talking to the real database.

2. Run the gates from the repository root:

   ```bash
   npm run check    # svelte-kit sync + svelte-check (types, Svelte diagnostics)
   npm run lint     # prettier --check . && eslint .
   npm test         # vitest run
   npm run test:e2e # isolated Playwright scenarios
   ```

   The browser suite starts its own server on 127.0.0.1:5399 with an in-memory database.
   Never point it at hosted Supabase. If Chromium is missing, run
   `npx playwright install --only-shell chromium` and repeat the suite.

3. If `lint` reports Prettier differences, run `npm run format` (or
   `npx prettier --write <files>` to limit it to the files you changed), then re-run
   `npm run lint`. Fix ESLint errors in code; don't disable rules to silence them.

4. On Linux or macOS, also run `npm run build`. If a Windows build fails with `EPERM` creating
   symlinks in `@sveltejs/adapter-vercel`, report that packaging failed even if Vite built both
   bundles. Recommend enabling Windows Developer Mode or rerunning on Linux. Only report a
   successful build when the full command exits successfully.

5. If `npm run check` fails on missing or outdated database types, the schema changed without
   regenerating `src/lib/db/types.ts`; see the `add-migration` skill.

Report each gate's result; never claim a gate passed without running it.
