-- Gym scouting is shared, read-only context for the challenge, never a pick restriction.
alter table public.series_gyms
	add column gym_types text[] not null default '{}' check (
		cardinality(gym_types) = 0 or (
		cardinality(gym_types) <= 2 and array_ndims(gym_types) = 1 and array_lower(gym_types, 1) = 1
		and (cardinality(gym_types) < 2 or gym_types[1] <> gym_types[2])
		and gym_types <@ array[
			'Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground',
			'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'
		])
	),
	add column leader_name text check (char_length(btrim(leader_name)) between 1 and 64),
	add column level_cap integer check (level_cap between 1 and 100),
	add column leader_team integer[] not null default '{}' check (cardinality(leader_team) <= 6);

-- Reuse the host lock, revision check and shuffle in the same transaction as the scouting data.
create function public.start_scouted_gym(
	target_id uuid, gym_label text, expected_revision integer, specialties text[] default '{}',
	leader text default null, cap integer default null, opponents integer[] default '{}'
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare
	new_gym uuid;
begin
	-- Only the scouting roster supports the four alternate forms used by the presets.
	if opponents is null or cardinality(opponents) > 6 or array_ndims(opponents) > 1 or exists (
		select from unnest(opponents) as opponent(id)
		where id is null or (id not between 1 and 1025 and id not in (10008, 10009, 10012, 10100))
	) then
		raise exception 'Invalid leader team' using errcode = '22023';
	end if;
	new_gym := public.start_series_gym(target_id, gym_label, expected_revision);
	update public.series_gyms set
		gym_types = specialties,
		leader_name = nullif(btrim(leader), ''),
		level_cap = cap,
		leader_team = opponents
	where id = new_gym;
	return new_gym;
end;
$$;

revoke execute on function public.start_scouted_gym(uuid, text, integer, text[], text, integer, integer[])
	from public, anon;
grant execute on function public.start_scouted_gym(uuid, text, integer, text[], text, integer, integer[])
	to authenticated;

create or replace function public.series_gym_board(target_id uuid, target_gym uuid) returns jsonb
	language sql stable security invoker set search_path = ''
as $$
	select jsonb_build_object(
		'name', s.name, 'revision', s.revision, 'label', g.label, 'position', g.position,
		'complete', g.completed_at is not null,
		'scouting', jsonb_build_object('types', g.gym_types, 'leader', g.leader_name,
			'levelCap', g.level_cap, 'team', g.leader_team),
		'members', (select jsonb_agg(jsonb_build_object('id', m.trainer_id, 'name', m.display_name))
			from public.series_members m where m.series_id = s.id),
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