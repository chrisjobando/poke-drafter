-- Return one member-scoped dashboard. A turn references the ordered roster instead of repeating UUIDs.
create function public.series_lobby_snapshot(target_id uuid) returns json
	language sql stable security invoker set search_path = ''
as $$
	with roster as (
		select m.trainer_id, m.display_name, p.appearance,
			row_number() over (order by m.joined_at, m.trainer_id) - 1 as seat
		from public.series_members m
		left join public.trainer_portraits p on p.trainer_id = m.trainer_id
		where m.series_id = target_id
	)
	select json_build_object(
		'name', s.name, 'host_id', s.host_id, 'status', s.status, 'archived', s.archived,
		'revision', s.revision, 'gym_preview', s.gym_preview,
		'members', (select json_agg(json_build_object(
			'trainer_id', m.trainer_id, 'display_name', m.display_name, 'portrait', m.appearance
		) order by m.seat) from roster m),
		'gyms', coalesce((select json_agg(json_build_object(
			'id', g.id, 'position', g.position, 'label', g.label, 'gym_types', g.gym_types,
			'completed_at', g.completed_at, 'paused', g.paused,
			'results', coalesce((select json_object_agg(r.trainer_id, r.outcome)
				from public.series_gym_results r where r.gym_id = g.id), '{}'::json),
			'turns', (select json_agg(json_build_array(
				t.turn_number, t.round_number, m.seat, t.species_id
			) order by t.turn_number)
				from public.series_turns t join roster m on m.trainer_id = t.trainer_id
				where t.gym_id = g.id)
		) order by g.position desc) from public.series_gyms g where g.series_id = s.id), '[]'::json)
	)
	from public.series s where s.id = target_id
$$;

revoke execute on function public.series_lobby_snapshot(uuid) from public, anon;
grant execute on function public.series_lobby_snapshot(uuid) to authenticated;