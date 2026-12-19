-- Store each private gym's shuffled schedule once. The first empty turn is the cursor.
create table public.series_gyms (
	id uuid primary key default gen_random_uuid(),
	series_id uuid not null references public.series (id) on delete cascade,
	position integer not null check (position > 0),
	label text not null check (char_length(btrim(label)) between 1 and 64),
	completed_at timestamptz,
	unique (series_id, position),
	unique (series_id, id)
);

create unique index series_one_live_gym on public.series_gyms (series_id) where completed_at is null;

create table public.series_turns (
	series_id uuid not null,
	gym_id uuid not null,
	turn_number integer not null check (turn_number > 0),
	round_number integer not null check (round_number between 1 and 6),
	trainer_id uuid not null,
	-- The bundled catalog covers the contiguous national species IDs 1 through 1025.
	species_id integer check (species_id between 1 and 1025),
	picked_at timestamptz,
	check ((species_id is null) = (picked_at is null)),
	primary key (gym_id, turn_number),
	unique (gym_id, round_number, trainer_id),
	unique (series_id, species_id),
	foreign key (series_id, gym_id) references public.series_gyms (series_id, id) on delete cascade,
	foreign key (series_id, trainer_id) references public.series_members (series_id, trainer_id)
);

alter table public.series_gyms enable row level security;
alter table public.series_turns enable row level security;
revoke all on public.series_gyms, public.series_turns from public, anon, authenticated;
grant select on public.series_gyms, public.series_turns to authenticated;

create policy "Members can see their gyms" on public.series_gyms
	for select to authenticated using (series_id in (select private.my_series_ids()));
create policy "Members can see their turns" on public.series_turns
	for select to authenticated using (series_id in (select private.my_series_ids()));

-- Start, finish, pick and the existing join command all serialize on the same row.
create function private.lock_host_series(target_id uuid, expected_revision integer) returns void
	language plpgsql set search_path = ''
as $$
declare
	current_series public.series;
begin
	select s.* into current_series from public.series s
	join public.trainers t on t.id = s.host_id
	where s.id = target_id and t.auth_id = (select auth.uid())
	for update of s;
	if not found then
		raise exception 'Only the host can manage gyms' using errcode = '42501';
	end if;
	if current_series.revision is distinct from expected_revision or current_series.status = 'complete'
		or exists (select from public.series_gyms where series_id = target_id and completed_at is null) then
		raise exception 'Series changed' using errcode = '40001';
	end if;
end;
$$;

revoke execute on function private.lock_host_series(uuid, integer) from public, anon, authenticated;

create function public.start_series_gym(target_id uuid, gym_label text, expected_revision integer)
	returns uuid language plpgsql security definer set search_path = ''
as $$
declare
	roster uuid[];
	size integer;
	new_gym uuid;
begin
	perform private.lock_host_series(target_id, expected_revision);
	select array_agg(trainer_id order by random()) into roster
	from public.series_members where series_id = target_id;
	size := cardinality(roster);
	if size < 2 or size * 6 > 1025 - (
		select count(*) from public.series_turns where series_id = target_id and species_id is not null
	) then
		raise exception 'Invalid roster or insufficient species' using errcode = '22023';
	end if;

	insert into public.series_gyms (series_id, position, label)
	select target_id, count(*) + 1, btrim(gym_label) from public.series_gyms where series_id = target_id
	returning id into new_gym;

	insert into public.series_turns (series_id, gym_id, turn_number, round_number, trainer_id)
	select target_id, new_gym, (r - 1) * size + seat, r,
		roster[case when r % 2 = 1 then seat else size + 1 - seat end]
	from generate_series(1, 6) r cross join generate_series(1, size) seat;

	update public.series set status = 'active', revision = revision + 1 where id = target_id;
	return new_gym;
end;
$$;

create function public.pick_series_species(
	target_id uuid, target_gym uuid, expected_turn integer, expected_revision integer, species integer
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
	current_revision integer;
	slot public.series_turns;
begin
	select s.revision into current_revision from public.series s
	where s.id = target_id and s.status = 'active' and s.id in (select private.my_series_ids())
	for update;
	if not found then
		raise exception 'Series unavailable' using errcode = '42501';
	end if;
	if current_revision is distinct from expected_revision then
		raise exception 'Series changed' using errcode = '40001';
	end if;

	select t.* into slot from public.series_turns t
	join public.series_gyms g on g.id = t.gym_id
	where t.series_id = target_id and t.gym_id = target_gym and g.completed_at is null
		and t.species_id is null
	order by t.turn_number limit 1;
	if not found or slot.turn_number is distinct from expected_turn then
		raise exception 'Turn changed' using errcode = '40001';
	end if;
	if not exists (select from public.trainers where id = slot.trainer_id and auth_id = (select auth.uid())) then
		raise exception 'Not your turn' using errcode = '42501';
	end if;
	if species is null or species not between 1 and 1025 then
		raise exception 'Unknown species' using errcode = '22023';
	end if;

	update public.series_turns set species_id = species, picked_at = now()
	where gym_id = target_gym and turn_number = slot.turn_number;
	if not exists (select from public.series_turns where gym_id = target_gym and species_id is null) then
		update public.series_gyms set completed_at = now() where id = target_gym;
	end if;
	update public.series set revision = revision + 1 where id = target_id returning revision into current_revision;
	return current_revision;
end;
$$;

create function public.finish_series(target_id uuid, expected_revision integer) returns integer
	language plpgsql security definer set search_path = ''
as $$
declare
	new_revision integer;
begin
	perform private.lock_host_series(target_id, expected_revision);
	update public.series set status = 'complete', revision = revision + 1
	where id = target_id and status = 'active' returning revision into new_revision;
	if not found then
		raise exception 'Complete a gym first' using errcode = '40001';
	end if;
	return new_revision;
end;
$$;

-- One RLS-scoped snapshot, including earlier picks only while this gym is live.
create function public.series_gym_board(target_id uuid, target_gym uuid) returns jsonb
	language sql stable security invoker set search_path = ''
as $$
	select jsonb_build_object(
		'name', s.name, 'revision', s.revision, 'label', g.label, 'position', g.position,
		'complete', g.completed_at is not null,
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

revoke execute on function public.start_series_gym(uuid, text, integer),
	public.pick_series_species(uuid, uuid, integer, integer, integer), public.finish_series(uuid, integer),
	public.series_gym_board(uuid, uuid) from public, anon;
grant execute on function public.start_series_gym(uuid, text, integer),
	public.pick_series_species(uuid, uuid, integer, integer, integer), public.finish_series(uuid, integer),
	public.series_gym_board(uuid, uuid) to authenticated;