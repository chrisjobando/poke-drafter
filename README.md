# PokeDrafter

A Pokémon draft tool. For each gym, trainers take turns picking Pokémon until every team has six;
a Pokémon can be drafted only once per gym. Picks show up live for everyone in the draft.

## Stack

- [SvelteKit 3](https://svelte.dev/docs/kit) with Svelte 5 runes, Vite 8, TypeScript 6
- Tailwind CSS 4 (`@tailwindcss/vite`) and flowbite-svelte
- [Supabase](https://supabase.com) for auth, Postgres (with row level security) and realtime
- [PokeAPI](https://pokeapi.co) via `pokenode-ts`; forms validated with `zod`
- Vitest, ESLint and Prettier; deployed to Vercel with `@sveltejs/adapter-vercel`

## Setup

Requires Node.js 22.17 or newer (SvelteKit 3's minimum; CI uses 24) and npm.

```bash
npm ci
cp .env.example .env   # then fill in your Supabase project URL and anon (publishable) key
npm run dev            # http://localhost:5173
```

`PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` are declared in `src/env.ts` and validated
when Vite starts, so `dev`, `build`, `check` and `test` all need them. Placeholder values are fine
for `check` and `test`.

Database changes go through migrations in `supabase/migrations` (see
[supabase/README.md](supabase/README.md)):

```bash
npx supabase login       # once, so the CLI can reach the hosted project
npx supabase link --project-ref fenbegitxegtkfntmodc   # once per clone
npx supabase db push --remote --skip-vault   # apply pending migrations to the linked project
npm run db:pull          # regenerate src/lib/db/types.ts and commit it
```

## Scripts

| Script                | What it does                                                        |
| --------------------- | ------------------------------------------------------------------- |
| `npm run dev`         | Start the Vite dev server                                           |
| `npm run build`       | Production build (Vercel output)                                    |
| `npm run preview`     | Preview the production build                                        |
| `npm run check`       | `svelte-kit sync` + `svelte-check` type checking                    |
| `npm run check:watch` | Type checking in watch mode                                         |
| `npm run lint`        | `prettier --check` + ESLint                                         |
| `npm run format`      | Format everything with Prettier                                     |
| `npm test`            | Run the Vitest suite once                                           |
| `npm run db:pull`     | Generate `src/lib/db/types.ts` from the hosted schema (needs login) |

Before opening a PR, run `npm run check`, `npm run lint` and `npm test` (CI runs the same).

## Project layout

```text
src/
  env.ts               public env var declarations
  hooks.server.ts      per-request Supabase client, JWT check, data helpers on event.locals
  lib/                 imported as #lib/... (see package.json "imports")
    components/        draft, pokemon, trainers and form components
    db/                generated types.ts, zod schemas, form action helpers
    server/            server-only helpers (PokeAPI lookups)
  routes/
    (app)/             the draft board (form actions + realtime subscriptions)
    (auth)/auth/       signin, signup, create-profile, signout, email confirm
supabase/
  migrations/          SQL migrations (schema + RLS policies)
```

## Auth and data access

`src/hooks.server.ts` creates a Supabase server client per request and verifies the session JWT
once with `getClaims()`. All tables have row level security: signed-in users can read everything,
and trainers can only create their own profile and team. A pick is accepted only for the trainer's
own team, on their turn in the active draft's gym, and only once per round: a team may hold at most
`round_number` Pokémon, up to six. An RLS policy and a locking trigger
(`check_team_pick_limit`) enforce this, and the draft action re-checks it, re-fetching Pokémon data
from PokeAPI rather than trusting the client.

Drafts and gyms are managed by an admin in the Supabase dashboard: which draft is active, which gym,
whose turn it is (`active_trainer`) and the round. Bump `round_number` after every trainer has
picked, and reset it to 1 when the gym changes; until it is bumped, trainers who already picked
this round can't pick again. Inserts made in the dashboard aren't limited.

## Deployment

The app deploys to Vercel; set `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` in the
Vercel project.

On Windows, `npm run build` can fail with `EPERM` when `adapter-vercel` creates symlinks.
Enable Windows Developer Mode or build on Linux, then rerun the build. This permission issue
doesn't affect `check`, `lint` or `test`.

## Copilot and agent tooling

`.github/copilot-instructions.md`, `.github/instructions/` and the skills in `.github/skills/`
(`add-migration`, `verify`) guide Copilot. `.github/mcp.json` (Copilot CLI/app) and
`.vscode/mcp.json` (VS Code) add the Svelte MCP server and a read-only Supabase MCP server for
this project (sign in with OAuth on first use). `.github/github-app.yml` defines Setup/Run/Verify
scripts for the GitHub Copilot app; Setup runs `npm install` and `scripts/copy-env.mjs`, which
copies the root checkout's `.env` into new worktrees.
