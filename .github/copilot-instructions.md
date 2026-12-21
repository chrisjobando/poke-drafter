# PokeDrafter — Copilot instructions

Pokémon draft app: per gym, trainers take turns drafting Pokémon onto teams of six. Setup, layout
and the auth model are in [README.md](../README.md); database workflow in
[supabase/README.md](../supabase/README.md).

## Stack (newer than most training data)

- **SvelteKit 3**: Kit options (adapter, preprocess) live in the `sveltekit()` plugin in
  `vite.config.ts`; there is no `svelte.config.js`. Import library code with the `#lib/...` subpath
  alias and an explicit `.ts` extension (`import { fault } from '#lib/db/utils.ts'`). `$lib` does
  not exist.
- Public env vars are declared in `src/env.ts` (`defineEnvVars`) and imported from
  `$app/env/public`. Never read `import.meta.env` or `process.env` for them.
- **Svelte 5 runes only**: `$props`, `$state`, `$derived`, `$effect`, `{@render children()}`,
  `onclick` attributes. No `export let`, `<slot>`, `$:` or `on:` directives.
- Tailwind 4 (configured in `src/app.css`, no `tailwind.config`), Obando UI, zod 4,
  pokenode-ts 5, TypeScript 6, Vite 8, Vitest 5, ESLint 10 flat config.
- Package manager is **pnpm**, pinned in `package.json` (`pnpm-lock.yaml`). Use
  `pnpm install --frozen-lockfile` and `pnpm exec` for local tools; don't use npm, bun or yarn.

## Before finishing

Run `pnpm check`, `pnpm lint` and `pnpm test`; all must pass. `pnpm format` fixes
Prettier issues. These need `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` (copy
`.env.example` to `.env`; placeholders are fine). `pnpm build` fails on Windows at the
adapter-vercel symlink step (EPERM) unless Developer Mode is on — that's not a code error.
Run `pnpm test:e2e` for the isolated browser suite. Install its browser once with
`pnpm exec playwright install --only-shell chromium` if missing.

## Conventions

- Prettier: tabs, single quotes, no trailing commas, width 100.
- Form actions return `success(message, data)` on success and `fail(status, fault(message, data))`
  on error, using helpers from `#lib/db/utils.ts`.
- Validate form input with zod schemas in `src/lib/db/schema/`; use `formatError` for field errors.
- Data access goes through the per-request client and helpers on `event.locals`
  (`src/hooks.server.ts`, typed in `src/app.d.ts`). Check and handle Supabase `error` results.
- Vitest tests are `*.test.ts` files next to the code they cover. Playwright scenarios are
  `tests/*.e2e.ts` and must use only the isolated fixture, never hosted accounts.

## Database

- Every schema change is a new migration in `supabase/migrations/`; never edit applied ones.
- Every table has RLS enabled with explicit policies. Never trust client input for draft rules.
- After a migration is applied, regenerate types with `pnpm db:pull` and commit
  `src/lib/db/types.ts`.
- Don't run `pnpm exec supabase db push`, change the hosted project, or `git push` unless the user asks.

## MCP servers

`.github/mcp.json` (Copilot CLI/app) and `.vscode/mcp.json` (VS Code) configure the Svelte MCP
server (Svelte 5/SvelteKit docs and autofixer — use it for Svelte questions) and the Supabase MCP
server (read-only, database + docs for this project; needs OAuth sign-in on first use).
