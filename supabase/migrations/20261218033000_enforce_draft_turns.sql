-- Enforce the draft rules in the database, since the anon key lets any signed-in trainer call the API directly.

-- One team per trainer per gym, so concurrent page loads can't create duplicates.
-- Fails if duplicates already exist: merge them in the dashboard first.
alter table public.teams add constraint teams_trainer_id_gym_id_key unique (trainer_id, gym_id);

-- The app reads the active draft with maybeSingle(), which fails if more than one is active.
create unique index drafts_single_active_idx on public.drafts (is_active) where is_active;

-- Trainers can only draft onto their own team, in the active gym, on their turn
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
	);

-- One pick per round, up to six: a team may hold at most least(6, round_number) Pokémon.
-- The count runs under a lock on the team row so two picks sent at once can't both pass.
-- Admins editing in the dashboard (no signed-in user) aren't limited.
create function public.check_team_pick_limit() returns trigger
	language plpgsql
	security definer
	set search_path = ''
as $$
declare
	pick_limit integer;
begin
	if (select auth.uid()) is null then
		return new;
	end if;

	perform 1 from public.teams where id = new.team_id for update;

	select least(6, drafts.round_number) into pick_limit
	from public.drafts
	where drafts.is_active and drafts.active_gym = new.gym_id;

	if (select count(*) from public.pokemon where team_id = new.team_id) >= coalesce(pick_limit, 6) then
		raise exception 'This team has already picked this round'
			using errcode = 'check_violation';
	end if;

	return new;
end;
$$;

create trigger pokemon_check_team_pick_limit
	before insert on public.pokemon
	for each row execute function public.check_team_pick_limit();
