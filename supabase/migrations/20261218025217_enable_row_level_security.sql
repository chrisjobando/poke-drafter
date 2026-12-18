-- Lock the tables down: the public anon key previously had full read/write access.
-- Drafts and gyms are managed from the dashboard (service role), so the app only reads them.

alter table public.gyms enable row level security;
alter table public.trainers enable row level security;
alter table public.teams enable row level security;
alter table public.pokemon enable row level security;
alter table public.drafts enable row level security;

-- Signed-in users can see the whole draft (needed for other trainers' teams and realtime)
create policy "Signed-in users can read gyms" on public.gyms
	for select to authenticated using (true);

create policy "Signed-in users can read trainers" on public.trainers
	for select to authenticated using (true);

create policy "Signed-in users can read teams" on public.teams
	for select to authenticated using (true);

create policy "Signed-in users can read drafted pokemon" on public.pokemon
	for select to authenticated using (true);

create policy "Signed-in users can read drafts" on public.drafts
	for select to authenticated using (true);

-- Trainers manage only their own profile, and can't make themselves admins
create policy "Users can create their own trainer profile" on public.trainers
	for insert to authenticated
	with check (auth_id = (select auth.uid()) and role = 'trainer');

create policy "Users can update their own trainer profile" on public.trainers
	for update to authenticated
	using (auth_id = (select auth.uid()))
	with check (auth_id = (select auth.uid()));

revoke update on table public.trainers from anon, authenticated;
grant update (display_name) on table public.trainers to authenticated;

-- Trainers can only create their own teams and draft onto them
create policy "Trainers can create their own teams" on public.teams
	for insert to authenticated
	with check (
		exists (
			select 1 from public.trainers
			where trainers.id = teams.trainer_id and trainers.auth_id = (select auth.uid())
		)
	);

create policy "Trainers can draft onto their own team" on public.pokemon
	for insert to authenticated
	with check (
		exists (
			select 1
			from public.teams
			join public.trainers on trainers.id = teams.trainer_id
			where teams.id = pokemon.team_id and trainers.auth_id = (select auth.uid())
		)
	);
