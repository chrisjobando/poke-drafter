-- Store a trainer's appearance once, visible only to them and fellow series members.
create table public.trainer_portraits (
	trainer_id uuid primary key references public.trainers (id) on delete cascade,
	appearance jsonb not null check (
		jsonb_typeof(appearance) = 'object'
		and appearance - array['style','cut','skin','hair','outfit'] = '{}'::jsonb
		and coalesce(appearance->>'style', '') in ('Neutral','Masculine','Feminine')
		and coalesce(appearance->>'cut', '') in ('Swept','Curls','Long')
		and coalesce(appearance->>'skin', '') in ('Porcelain','Honey','Bronze','Umber','Espresso')
		and coalesce(appearance->>'hair', '') in ('Ink','Chestnut','Auburn','Blond','Silver')
		and coalesce(appearance->>'outfit', '') in ('Scarlet','Amber','Pine','Cobalt','Violet')
	)
);

alter table public.trainer_portraits enable row level security;
revoke all on public.trainer_portraits from public, anon, authenticated;
grant select, insert, update (appearance) on public.trainer_portraits to authenticated;

create policy "Trainers can see their own and fellow members' portraits" on public.trainer_portraits
	for select to authenticated using (
		trainer_id in (select id from public.trainers where auth_id = (select auth.uid()))
		or trainer_id in (select trainer_id from public.series_members)
	);
create policy "Trainers can create their own portrait" on public.trainer_portraits
	for insert to authenticated with check (
		trainer_id in (select id from public.trainers where auth_id = (select auth.uid()))
	);
create policy "Trainers can update their own portrait" on public.trainer_portraits
	for update to authenticated using (
		trainer_id in (select id from public.trainers where auth_id = (select auth.uid()))
	) with check (
		trainer_id in (select id from public.trainers where auth_id = (select auth.uid()))
	);

-- Keep name and appearance changes atomic without rewriting historical roster names.
create function public.save_trainer_profile(trainer_name text, portrait jsonb)
	returns void language plpgsql security invoker set search_path = ''
as $$
declare
	owner_id uuid;
begin
	if trainer_name is null or char_length(btrim(trainer_name)) not between 1 and 16 then
		raise exception 'Invalid name' using errcode = '22023';
	end if;
	update public.trainers set display_name = btrim(trainer_name)
	where auth_id = (select auth.uid()) returning id into strict owner_id;
	insert into public.trainer_portraits (trainer_id, appearance) values (owner_id, portrait)
	on conflict (trainer_id) do update set appearance = excluded.appearance;
end;
$$;
revoke execute on function public.save_trainer_profile(text, jsonb) from public, anon;
grant execute on function public.save_trainer_profile(text, jsonb) to authenticated;

create or replace function public.series_gym_board(target_id uuid, target_gym uuid) returns jsonb
	language sql stable security invoker set search_path = ''
as $$
	select jsonb_build_object(
		'name', s.name, 'revision', s.revision, 'label', g.label, 'position', g.position,
		'complete', g.completed_at is not null, 'host', s.host_id, 'paused', g.paused,
		'scouting', jsonb_build_object('types', g.gym_types, 'leader', g.leader_name,
			'levelCap', g.level_cap, 'team', g.leader_team),
		'members', (select jsonb_agg(jsonb_build_object('id', m.trainer_id, 'name', m.display_name,
				'portrait', a.appearance, 'outcome', coalesce(r.outcome, 'pending')))
			from public.series_members m left join public.series_gym_results r
				on r.gym_id = g.id and r.trainer_id = m.trainer_id
			left join public.trainer_portraits a on a.trainer_id = m.trainer_id
			where m.series_id = s.id),
		'turns', (select jsonb_agg(jsonb_build_object(
			'number', t.turn_number, 'round', t.round_number, 'trainer', t.trainer_id,
			'species', t.species_id) order by t.turn_number)
			from public.series_turns t where t.gym_id = g.id),
		'previous', coalesce((select jsonb_agg(jsonb_build_object(
			'species', t.species_id, 'trainer', t.trainer_id, 'gym', p.label, 'position', p.position,
			'round', t.round_number, 'number', t.turn_number))
			from public.series_turns t join public.series_gyms p on t.gym_id = p.id
			where g.completed_at is null and t.series_id = s.id and p.position < g.position
				and t.species_id is not null), '[]'::jsonb)
	)
	from public.series s join public.series_gyms g on g.series_id = s.id
	where s.id = target_id and g.id = target_gym
$$;