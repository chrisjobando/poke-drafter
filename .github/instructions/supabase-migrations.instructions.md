---
applyTo: 'supabase/migrations/**'
---

# Supabase migrations

- Create files with `pnpm exec supabase migration new <snake_case_name>`; never edit or rename a
  migration that may already be applied — write a follow-up migration instead.
- Start each file with a short comment explaining why the change exists.
- Lowercase SQL, tabs, schema-qualified names (`public.teams`), one statement per logical change.
- New tables: `enable row level security` in the same migration, then explicit `create policy`
  statements per operation (`for select`/`insert`/`update`/`delete`) `to authenticated`.
  Name policies as plain sentences ("Trainers can draft onto their own team").
- Write policies with `(select auth.uid())` (evaluated once per statement) and link rows to the
  caller through `public.trainers.auth_id`. Inserts must check ownership in `with check`.
- Don't add insert/update/delete policies on `drafts` or `gyms`; admins manage them in the
  dashboard with the service role.
- Prefer constraints (`unique`, `check`, foreign keys) for invariants the app relies on, and
  backfill existing rows before adding `not null`.
- Add tables the client subscribes to with `alter publication supabase_realtime add table ...`.
- For grants that must be narrower than the default, `revoke` then `grant` specific columns.
- After writing a migration, follow the `add-migration` skill: it is applied only when the user
  asks, then types are regenerated with `pnpm db:pull`.
