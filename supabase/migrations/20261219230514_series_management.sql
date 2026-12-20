-- Archiving changes visibility in My series, never membership, history or draft state.
alter table public.series add column archived boolean not null default false
	check (not archived or status = 'complete');

create function public.manage_series(
	target_id uuid, expected_revision integer, command text,
	new_name text default null, member_id uuid default null
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
	group_row public.series;
	new_revision integer;
begin
	select s.* into group_row from public.series s
	join public.trainers t on t.id = s.host_id
	where s.id = target_id and t.auth_id = (select auth.uid())
	for update of s;
	if not found then
		raise exception 'Only the host can manage the series' using errcode = '42501';
	end if;
	if group_row.revision is distinct from expected_revision then
		raise exception 'Series changed' using errcode = '40001';
	end if;

	if command = 'rename' and char_length(btrim(new_name)) between 1 and 64 then
		group_row.name := btrim(new_name);
	elsif command = 'remove' and group_row.status = 'lobby' and member_id <> group_row.host_id then
		delete from public.series_members where series_id = target_id and trainer_id = member_id;
		if not found then
			raise exception 'Trainer no longer on roster' using errcode = '40001';
		end if;
		-- The old invite must not allow an immediate rejoin.
		perform public.series_invite_code(target_id, true);
	elsif command in ('archive', 'restore') and group_row.status = 'complete'
		and group_row.archived = (command = 'restore') then
		group_row.archived := command = 'archive';
	else
		raise exception 'Invalid series change' using errcode = '22023';
	end if;

	update public.series set name = group_row.name, archived = group_row.archived,
		revision = revision + 1 where id = target_id returning revision into new_revision;
	return new_revision;
end;
$$;

-- One member-scoped row per series, without transferring every turn to the home page.
create function public.series_overview() returns table (
	id uuid, name text, status text, archived boolean, revision integer,
	host_id uuid, member_count integer, paused boolean, my_turn boolean, turn_number integer
) language sql stable security invoker set search_path = ''
as $$
	select s.id, s.name, s.status, s.archived, s.revision, s.host_id,
		(select count(*)::integer from public.series_members m where m.series_id = s.id),
		coalesce(g.paused, false),
		coalesce(not g.paused and next_pick.trainer_id = (
			select t.id from public.trainers t where t.auth_id = (select auth.uid())
		), false), coalesce(next_pick.turn_number, 0)
	from public.series s
	left join public.series_gyms g on g.series_id = s.id and g.completed_at is null
	left join lateral (
		select t.trainer_id, t.turn_number from public.series_turns t
		where t.gym_id = g.id and t.species_id is null order by t.turn_number limit 1
	) next_pick on true
	order by s.created_at desc, s.id
$$;

revoke execute on function public.manage_series(uuid, integer, text, text, uuid),
	public.series_overview() from public, anon;
grant execute on function public.manage_series(uuid, integer, text, text, uuid),
	public.series_overview() to authenticated;