---
name: add-migration
description: Add a Supabase database migration to PokeDrafter — create the timestamped SQL file, write the schema change with row level security policies, and update the generated types and app code. Use when a change needs a new table, column, constraint, index, policy, function or trigger.
---

# Add a Supabase migration

Follow `.github/instructions/supabase-migrations.instructions.md` for SQL style and RLS rules.

1. Create the file (the CLI is a dev dependency; no login needed for this step):

   ```bash
   npx supabase migration new <snake_case_name>
   ```

   This writes `supabase/migrations/<UTC timestamp>_<name>.sql`. Never edit a migration that may
   already be applied; add a new one.

2. Write the SQL:
   - Explain the change in a leading comment.
   - Enable RLS on every new table and add explicit policies per operation `to authenticated`,
     using `(select auth.uid())` and `public.trainers.auth_id` for ownership.
   - Draft rules (active draft, trainer's turn, active gym, one pick per round up to six) are
     enforced by the pokemon insert policy and the `check_team_pick_limit` trigger; keep the server
     check in `src/routes/(app)/+page.server.ts` consistent with them.
   - Back-fill existing rows before adding `not null` or unique constraints.

3. Update the code that uses the changed schema. If the change can't be applied yet, edit
   `src/lib/db/types.ts` by hand to match the generated shape so `npm run check` passes, and say so.

4. Apply it **only when the user explicitly asks**. Follow `supabase/README.md` to link the
   checkout. Check the dry run's target and pending files against the request before applying:

   ```bash
   npx supabase db push --remote --skip-vault --dry-run
   npx supabase db push --remote --skip-vault
   npx supabase migration list --remote
   ```

5. Regenerate the types after the migration is applied, and commit them with the migration:

   ```bash
   npm run db:pull         # rewrites src/lib/db/types.ts from the hosted schema
   ```

6. Run the gates (see the `verify` skill): `npm run check`, `npm run lint`, `npm test`.

Report which migration file was added, whether it was applied, and whether `types.ts` was
regenerated or hand-edited.
