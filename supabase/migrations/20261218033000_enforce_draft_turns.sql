-- Enforce the draft rules in the database, since the anon key lets any signed-in trainer call the API directly.

-- One team per trainer per gym, so concurrent page loads can't create duplicates.
-- Fails if duplicates already exist: merge them in the dashboard first.
alter table public.teams add constraint teams_trainer_id_gym_id_key unique (trainer_id, gym_id);

-- The app reads the active draft with maybeSingle(), which fails if more than one is active.
create unique index drafts_single_active_idx on public.drafts (is_active) where is_active;

-- Trainers can only draft onto their own team, in the active gym, on their turn, until the team is full
drop policy "Trainers can draft onto their own team" on public.pokemon;

create policy "Trainers can draft onto their own team on their turn" on public.pokemon
	for insert to authenticated
	with check (
		exists (
			select 1
			from public.teams
			join public.trainers on trainers.id = teams.trainer_id
			join public.drafts on drafts.is_active
				and drafts.active_trainer = trainers.id
				and drafts.active_gym = teams.gym_id
			where teams.id = pokemon.team_id and trainers.auth_id = (select auth.uid())
		)
		and (select count(*) from public.pokemon as drafted where drafted.team_id = pokemon.team_id) < 6
	);
