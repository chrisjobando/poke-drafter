# Supabase

Schema, row level security (RLS) policies and the CLI config for the hosted PokeDrafter project.
The Supabase CLI is a dev dependency, so run it with `pnpm exec supabase`. Log in once with
`pnpm exec supabase login`, then link each clone with
`pnpm exec supabase link --project-ref fenbegitxegtkfntmodc` so `db push` knows which project to target.

## Migrations

Every schema change is a new file in `migrations/`, named `YYYYMMDDHHMMSS_short_name.sql` (UTC
timestamp, snake_case name). Never edit a migration that has already been applied; add a new one.

```bash
pnpm exec supabase migration new add_trade_requests   # creates migrations/<timestamp>_add_trade_requests.sql
pnpm exec supabase db push --remote --skip-vault --dry-run   # preview pending migrations
pnpm exec supabase db push --remote --skip-vault             # apply them to the linked project
pnpm db:pull                                 # regenerates src/lib/db/types.ts
```

`db push` defaults to the local database. `--remote` targets the linked project and
`--skip-vault` leaves Vault secrets unchanged. After applying the hosted migrations, run
`pnpm db:pull`, then `pnpm check`, and commit the regenerated `src/lib/db/types.ts` with the
migration.

## RLS expectations

- Every new table runs `alter table ... enable row level security` and gets explicit policies for
  each operation the app needs, scoped to the `authenticated` role.
- Use `(select auth.uid())` in policies and tie writes back to the caller through
  `trainers.auth_id`.
- Trainers create their own profiles. Only series members can read their group’s draft data.
- `create_trainer_profile` creates the caller's trainer and portrait in one transaction.
  Submitting setup again leaves an existing profile intact. `save_trainer_profile` updates
  the caller's name and `trainer_portraits` appearance together.
  Only the owner and trainers sharing a series can read the portrait. Roster names stay fixed.
  Keep `trainer_portraits_appearance_check` aligned with `PortraitSchema.ts`, including the
  Braids hairstyle and the Indigo, Rose, Teal and Graphite palette additions.
- The historical `drafts`, `gyms`, `teams` and `pokemon` tables and their policies remain in
  the database for existing records. The app no longer reads or writes those tables.
- Tables the draft board listens to must be added to the `supabase_realtime` publication.

## Private series

`series` and `series_members` are readable only by members. Authenticated callers use
`create_series`, `join_series`, `preview_series_invite` and the host-only `series_invite_code`
function rather than direct writes. Replacing the link rotates its private seed. Only the
series revision is needed to trigger a roster refresh; invitation seeds are not published.

`series_overview` reads the first unfilled turn per live gym under the caller's RLS policies.
`series_lobby_snapshot(target_id)` reads one series dashboard under the same member policies.
It returns the roster in join order (trainer ID breaks ties), gyms newest first, results keyed
by trainer ID and turns ordered by pick number. Each turn is `[number, round, seat, species]`:
`seat` indexes the **unsorted-by-rank**, zero-based roster from that snapshot, and `species`
is null for an empty slot. Resolve seats before ranking members. The host-only invitation
remains a separate read. No roster, turn or result data is cached between requests.

`manage_series` locks the series and checks the host and revision. Removing a guest in the
lobby also rotates the invitation in the same transaction. Archiving is a reversible list
change on completed series only and does not alter results or membership.

`start_series_gym`, `pick_series_species` and `finish_series` lock the series row and check
the caller and expected revision. App users cannot write gyms or turns directly.
Starting locks the roster (minimum two trainers); the first unfilled turn is current.
`series_gym_board` returns one member-scoped snapshot. The client subscribes to the series
revision rather than individual turn events.

`share_gym_preview` updates the member-visible `series.gym_preview` only while the host is
preparing a gym. A changed preview advances the revision without creating turns or closing
invitations. Starting any gym or ending the series clears the preview. Only the final start
command sets the saved gym’s scouting data.

`record_gym_result` lets the host set or correct a member's outcome for a completed gym.
The expected outcome prevents stale edits. Missing and cleared results are pending. Wins in
`series_gym_results` are the only source of badges. Lobby and results pages subscribe to this
member-only table separately so corrections never advance the series revision or invalidate a pick.

`control_series_draft` shares the series lock and revision check used for picks. The host can
pause or resume an unfinished gym, or clear the last filled slot while paused. A trigger blocks
new picks while paused. The board snapshot includes pause state, host and member outcomes.

`start_scouted_gym` calls `start_series_gym` and saves up to two distinct specialties, leader, level cap
and opponent IDs in the same transaction. The board snapshot includes these details in live gyms
and results. A name-only gym still works. Only the scouting roster accepts the alternate form IDs
for Heat, Wash and Mow Rotom and Alolan Raichu; draft picks always use the national species ID.

`src/lib/species.json` maps national species IDs to English names and default-form types from
[PokéAPI's CSV data](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv)
(`pokemon_species`, `pokemon_species_names`, `pokemon`, `pokemon_types`, `types`).
The supported IDs are 1–1025. Keep IDs stable. Expanding that range requires a new migration
updating the turn constraint, pick validation and gym capacity check as well as the catalog.

To check the migrations locally, apply them to a disposable Supabase instance and run these
commands from the repo root with `PGHOST`, `PGPORT`, `PGUSER` and `PGDATABASE` pointing to it.
Both scripts roll back their fixtures.

```bash
psql -v ON_ERROR_STOP=1 -f supabase/tests/private_series.sql
psql -v ON_ERROR_STOP=1 -f supabase/tests/series_gyms.sql
```

Generate local types with `pnpm exec supabase gen types typescript --schema public` against that stack;
`pnpm db:pull` instead reads the hosted schema.

`.temp/` is local CLI state and is not committed.
