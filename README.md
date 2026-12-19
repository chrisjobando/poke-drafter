# PokeDrafter

A Pokémon draft tool. Trainers take turns picking teams of six. In a private series, a species
can be picked only once across all gyms. The standalone board limits picks to once per gym.

## Stack

- [SvelteKit 3](https://svelte.dev/docs/kit) with Svelte 5 runes, Vite 8, TypeScript 6
- [Obando UI](https://github.com/chrisjobando/obando-ui) for Svelte controls, themes and typography;
  Tailwind CSS 4 (`@tailwindcss/vite`) for layout
- [Supabase](https://supabase.com) for auth, Postgres (with row level security) and realtime
- [PokeAPI](https://pokeapi.co) via `pokenode-ts`; forms validated with `zod`
- Vitest, ESLint and Prettier; deployed to Vercel with `@sveltejs/adapter-vercel`

## Setup

Requires Node.js 22.17 or newer (SvelteKit 3's minimum; CI uses 24) and npm.

When running `npm run dev` or `npm run demo` on localhost, the **Local preview** toolbar switches
between Mobile (390px), Tablet (768px) and Desktop (1280px or wider) without reloading the app.
The preview scales down to fit and remembers the view for that tab. The toolbar is absent from
production builds. Changing the view does not change which database the app uses.

### Local demo (no Supabase or PokéAPI)

Run `npm ci` once, then `npm run demo` and open [the simulator](http://127.0.0.1:5312/).
No `.env`, account or database is needed. This separate SvelteKit app in `src/demo` shares the
board components and styles, not the production hooks, page actions, Realtime client or API
lookups. It uses 33 local species with initials instead of remote sprites.

- Play as Ada. Press a blue key or enter a name and choose **Preview** to scan a Pokémon.
  Select a name in the evolution family to switch previews without making a pick.
  A lock marks another trainer's pick and a check marks yours. Both stay available to preview,
  with the trainer, round and overall pick number shown instead of **Draft**.
  Use **Draft** to confirm your choice. A capsule carries your pick to its team slot. Interact
  again to skip the animation, or enable reduced motion to skip it entirely.
- **Simulate** makes one opponent pick. A shorter capsule drop highlights the new team slot.
  If the slot is offscreen, a compact reveal shows the pick without scrolling the board.
  **Autoplay opponents** runs Ben and Cam every 1.5 seconds and waits on your turns.
- **Draft phase** replaces the current practice gym with a preset. Try **Snake reversal** for
  two consecutive turns, **Last pick** to reach results, or **No active draft** to start with
  a shuffled order. Each six-round gym ends after 18 unique picks.
- Refresh keeps the practice gym in a demo-only session cookie. **Reset** clears picks, puts Ada
  first and stops autoplay. **Play again** shuffles a fresh gym. This simulates one gym at a time,
  not the full [private series](docs/private-series.md) or production multiplayer.

### Connected app

The standalone board uses the same preview scan and player and opponent pick animations as the
demo. Availability follows the active gym, including new picks received through Realtime. Taken
species can still be previewed. The status shows the trainer and chronological pick number;
standalone picks don't store the round they were made in. An admin still advances the turn.

```bash
npm ci
cp .env.example .env   # then fill in your Supabase project URL and anon (publishable) key
npm run dev            # http://localhost:5173
```

`PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` are declared in `src/env.ts` and validated
when Vite starts, so `dev`, `build`, `check` and `test` all need them. Placeholder values are fine
for `check` and `test`.

`npm ci` installs Obando UI from the versioned archive in `vendor/`. To upgrade, copy the
[verified archive](https://github.com/chrisjobando/obando-ui#local-package-archive) into that
directory, run `npm install ./vendor/obando-ui-<version>.tgz`, and keep the archive, manifest and
lockfile together. The package includes the library and font licenses. Import its stylesheet once
in `src/app.css` and components from `@chrisjobando/obando-ui/svelte`. The theme control defaults
to the system preference and stores explicit light or dark choices in the browser.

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
| `npm run demo`        | Run the isolated local draft simulator on port 5312                 |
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
    components/        draft, pokemon and form components
    db/                generated types.ts, zod schemas, form action helpers
    server/            server-only Pokémon lookups and private series queries
  routes/
    (app)/             standalone draft board, private series and invites
    (auth)/auth/       signin, signup, create-profile, signout, email confirm
supabase/
  migrations/          SQL migrations (schema + RLS policies)
```

## Pokédex

The six keys show **Recommended** picks by default. Ranking considers the gym specialties,
same-type attacks against the leader's actual team, unprotected weaknesses and repeated types
on your current team, and default-form base stats. The shortlist favors distinct type combinations
and never recommends taken species. See **Draft fit** in the preview for the reasoning.

Search by name or national number (for example `#025`). Clear the search to return to your
shortlist. Star a species in its preview or in **Browse** to save it to **Favorites**. Stars are
stored per trainer in this browser, not on the server. The keys show the six most recent favorites.
**Browse** opens the full-screen PC. Choose **Close** or press Escape to return to the handheld
with your selection. Reduced motion skips the device swap. Filter by type, generation or
availability, and sort by matchup, number or base stats. **Recommended** puts the six handheld
picks first, ordered by score. Filters narrow that same shortlist rather than assigning new badges. **Draft score**
sorts purely by the number on each card, including taken species unless filtered out.
Gold trim marks recommendations, a lock marks another trainer's
pick and a check marks yours. Select a card to inspect all six base stats and evolution stages
beside the grid, or in the details drawer on phones. Close the drawer to return to the same
filters. Only **Draft** commits a pick. The isolated simulator uses only its 33 local species.

`src/lib/series/baseStats.json` is keyed by national species ID. Its rows contain the generation,
HP, Attack, Defense, Special Attack, Special Defense and Speed, from the default form in
[PokéAPI's `pokemon_species`, `pokemon` and `pokemon_stats` data](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv).
Update it alongside `src/lib/species.json` when expanding the catalog.

## Private series

After applying the migrations through `20261219161417_series_draft_controls.sql` to your development database, open
**My series** from the draft board. Create a series to join it as its playing host. Copy the
group invite into another browser profile, sign in or create a trainer, then select **Join series**.
Opening the link alone doesn't add a member. Hosts can replace a link without removing members.
The lobby updates through Realtime; **Refresh** also reloads the roster. Only members can read it.

Before the first gym and between gyms, the host’s valid edits are shared automatically. Other
trainers can inspect the upcoming gym and expand opponents to see weaknesses. **Prepare your picks**
shows recommendations for the latest shared settings, excludes earlier picks from the shortlist
and uses the same browser favorites as the live draft. Browsing cannot reserve or draft a species.

Allow your app's `/auth/confirm` URL (including the `invite` query parameter) in Supabase Auth
redirect settings for email confirmation. The invite survives sign-in, signup and profile creation.

1. With at least **two trainers**, including the host, name the gym.
   Optionally choose up to two specialties to suggest a name, set a leader and level cap, or
   enter up to six opponents. The Pokédex evaluates each specialty separately, not as one
   dual-type opponent. With a single specialty, **Load Pixelmon preset** fills an editable roster for the ten
   [base-mod gyms](https://pixelmonmod.com/wiki/Gym). The cap is a reminder, not a pick restriction.
   Choose **Start gym** to close invitations and lock the roster for the series. Everyone can open the live
   draft from the series page.
2. The order is shuffled once per gym and reverses each round. Each accepted pick advances the
   turn automatically. At a reversal the same trainer makes two separate picks. If someone
   disconnects, the turn waits for them. **Refresh** reloads the saved board. The host can **Pause draft**
   to block picks. While paused, **Undo last pick** asks for confirmation, returns that species to
   the pool and restores its trainer’s turn. **Resume draft** continues the same order. A completed
   draft cannot be reopened.
   Open **Scout the gym** to inspect the opposition. In the Pokédex, **Moves vs. leader’s team**
   compares attacks of the previewed species' types against each opponent's combined types.
   These multipliers ignore abilities, items and movesets. The leader's roster never reserves picks.
3. After six rounds, return to the series to review results. The host can start a fresh gym or
   permanently **End series**. Earlier picks stay unavailable, but their evolutions remain
   separate species. Saved teams are still readable if PokéAPI is unavailable.
4. After playing outside the app, open a completed draft under **Gym results**. The host records
   **Win** or **Loss** for each trainer, including themselves. **Clear** restores **Pending**.
   A win earns one badge for that gym. Corrections update the badge count, even after the series
   ends. Recording results is optional and never blocks the next draft.

The series dashboard shows the current draft, remaining species and gym history. Standings
rank trainers by badges only; ties share a place (1, 1, 3). Open a trainer’s row for their
series record, badge case and picks by gym. Win rate excludes pending results. Only you see
your browser’s favorites.

The [design notes](docs/private-series.md) describe the rules. The local simulator and standalone
board are independent of private series.

## Auth and data access

`src/hooks.server.ts` creates a Supabase server client per request and verifies the session JWT
once with `getClaims()`. All tables have row level security: signed-in users can read standalone draft data,
and trainers can only create their own profile and team. A pick is accepted only for the trainer's
own team, on their turn in the active draft's gym, and only once per round: a team may hold at most
`round_number` Pokémon, up to six. An RLS policy and a locking trigger
(`check_team_pick_limit`) enforce this, and the draft action re-checks it, re-fetching Pokémon data
from PokeAPI rather than trusting the client.

Standalone drafts and gyms are managed by an admin in the Supabase dashboard: which draft is active, which gym,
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
