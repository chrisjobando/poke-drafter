-- A paused gym keeps its turn order and can only be resumed or corrected by its host.
alter table public.series_gyms add column paused boolean not null default false
	check (not paused or completed_at is null);

-- pick_series_species already holds the series lock when filling a slot.
create function private.reject_paused_pick() returns trigger language plpgsql set search_path = ''
as $$
begin
	if exists (select from public.series_gyms where id = new.gym_id and paused) then
		raise exception 'Draft paused' using errcode = '40001';
	end if;
	return new;
end;
$$;

create trigger reject_paused_pick before update of species_id on public.series_turns
	for each row when (new.species_id is not null) execute function private.reject_paused_pick();

create function public.control_series_draft(
	target_id uuid, target_gym uuid, expected_revision integer, command text
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
	current_revision integer;
	is_paused boolean;
begin
	select s.revision into current_revision from public.series s
	join public.trainers t on t.id = s.host_id
	where s.id = target_id and t.auth_id = (select auth.uid())
	for update of s;
	if not found then
		raise exception 'Only the host can control the draft' using errcode = '42501';
	end if;
	select paused into is_paused from public.series_gyms
	where series_id = target_id and id = target_gym and completed_at is null;
	if not found or current_revision is distinct from expected_revision then
		raise exception 'Draft changed' using errcode = '40001';
	end if;
	if command = 'undo' and is_paused then
		update public.series_turns set species_id = null, picked_at = null
		where gym_id = target_gym and turn_number = (
			select max(turn_number) from public.series_turns
			where gym_id = target_gym and species_id is not null
		);
		if not found then
			raise exception 'No pick to undo' using errcode = '22023';
		end if;
	elsif (command = 'pause' and not is_paused) or (command = 'resume' and is_paused) then
		update public.series_gyms set paused = not is_paused where id = target_gym;
	else
		raise exception 'Invalid draft control' using errcode = '22023';
	end if;
	update public.series set revision = revision + 1 where id = target_id returning revision into current_revision;
	return current_revision;
end;
$$;

revoke execute on function public.control_series_draft(uuid, uuid, integer, text) from public, anon;
grant execute on function public.control_series_draft(uuid, uuid, integer, text) to authenticated;

-- Read the pause flag, revision, turn and member outcomes in the same RLS-scoped snapshot.
create or replace function public.series_gym_board(target_id uuid, target_gym uuid) returns jsonb
	language sql stable security invoker set search_path = ''
as $$
	select jsonb_build_object(
		'name', s.name, 'revision', s.revision, 'label', g.label, 'position', g.position,
		'complete', g.completed_at is not null, 'host', s.host_id, 'paused', g.paused,
		'scouting', jsonb_build_object('types', g.gym_types, 'leader', g.leader_name,
			'levelCap', g.level_cap, 'team', g.leader_team),
		'members', (select jsonb_agg(jsonb_build_object('id', m.trainer_id, 'name', m.display_name,
				'outcome', coalesce(r.outcome, 'pending')))
			from public.series_members m left join public.series_gym_results r
				on r.gym_id = g.id and r.trainer_id = m.trainer_id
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