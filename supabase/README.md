# Supabase

Schema, row level security (RLS) policies and the CLI config for the hosted PokeDrafter project.
The Supabase CLI is a dev dependency, so run it with `npx supabase`. Log in once with
`npx supabase login`, then link each clone with
`npx supabase link --project-ref fenbegitxegtkfntmodc` so `db push` knows which project to target.

## Migrations

Every schema change is a new file in `migrations/`, named `YYYYMMDDHHMMSS_short_name.sql` (UTC
timestamp, snake_case name). Never edit a migration that has already been applied; add a new one.

```bash
npx supabase migration new add_trade_requests   # creates migrations/<timestamp>_add_trade_requests.sql
npx supabase db push --remote --skip-vault --dry-run   # preview pending migrations
npx supabase db push --remote --skip-vault             # apply them to the linked project
npm run db:pull                                 # regenerates src/lib/db/types.ts
```

`db push` defaults to the local database. `--remote` targets the linked project and
`--skip-vault` leaves Vault secrets unchanged. After applying the hosted migrations, run
`npm run db:pull`, then `npm run check`, and commit the regenerated `src/lib/db/types.ts` with the
migration.

## RLS expectations

- Every new table runs `alter table ... enable row level security` and gets explicit policies for
  each operation the app needs, scoped to the `authenticated` role.
- Use `(select auth.uid())` in policies and tie writes back to the caller through
  `trainers.auth_id`.
- Signed-in users can read draft data; trainers only write their own profile, team and picks.
- `drafts` and `gyms` have no write policies: an admin manages them (advancing `active_trainer`
  and `round_number`) in the Supabase dashboard with the service role. Picks are capped at
  `least(6, round_number)` per team by the `check_team_pick_limit` trigger.
- Tables the draft board listens to must be added to the `supabase_realtime` publication.

## Series lobbies

`series` and `series_members` are readable only by members. Authenticated callers use
`create_series`, `join_series`, `preview_series_invite` and the host-only `series_invite_code`
function rather than direct writes. Replacing the link rotates its private seed. Only the
series revision is needed to trigger a roster refresh; invitation seeds are not published.

To check the migration locally, apply the migrations to a disposable Supabase instance and run
`psql -v ON_ERROR_STOP=1 -f supabase/tests/private_series.sql` from the repo root with `PGHOST`,
`PGPORT`, `PGUSER` and `PGDATABASE` pointing to that instance. The script rolls back its fixtures.
Generate local types with `npx supabase gen types typescript --schema public` against that stack;
`npm run db:pull` instead reads the hosted schema.

`.temp/` is local CLI state and is not committed.
