-- A finished draft unlocks optional battle results. Only a win counts as a badge.
create table public.series_gym_results (
	series_id uuid not null,
	gym_id uuid not null,
	trainer_id uuid not null,
	outcome text not null check (outcome in ('win', 'loss', 'pending')),
	primary key (gym_id, trainer_id),
	foreign key (series_id, gym_id) references public.series_gyms (series_id, id) on delete cascade,
	foreign key (series_id, trainer_id) references public.series_members (series_id, trainer_id)
);

alter table public.series_gym_results enable row level security;
revoke all on public.series_gym_results from public, anon, authenticated;
grant select on public.series_gym_results to authenticated;
create policy "Members can see their gym results" on public.series_gym_results
	for select to authenticated using (series_id in (select private.my_series_ids()));

create function public.record_gym_result(
	target_id uuid, target_gym uuid, target_trainer uuid, expected_outcome text, result text
) returns void language plpgsql security definer set search_path = ''
as $$
declare
	previous text;
begin
	perform 1 from public.series s join public.trainers t on t.id = s.host_id
	where s.id = target_id and t.auth_id = (select auth.uid());
	if not found then
		raise exception 'Only the host can record results' using errcode = '42501';
	end if;
	-- Lock this gym, not the series: older results can change while a new draft is live.
	perform 1 from public.series_gyms g where g.id = target_gym and g.series_id = target_id
		and g.completed_at is not null for update;
	if not found or not exists (
		select from public.series_members where series_id = target_id and trainer_id = target_trainer
	) or result is null or result not in ('win', 'loss', 'pending') then
		raise exception 'Invalid gym result' using errcode = '22023';
	end if;

	select outcome into previous from public.series_gym_results
	where gym_id = target_gym and trainer_id = target_trainer;
	previous := coalesce(previous, 'pending');
	if previous is distinct from expected_outcome then
		raise exception 'Result changed' using errcode = '40001';
	end if;
	if previous <> result then
		insert into public.series_gym_results (series_id, gym_id, trainer_id, outcome)
		values (target_id, target_gym, target_trainer, result)
		on conflict (gym_id, trainer_id) do update set outcome = excluded.outcome;
	end if;
end;
$$;

revoke execute on function public.record_gym_result(uuid, uuid, uuid, text, text) from public, anon;
grant execute on function public.record_gym_result(uuid, uuid, uuid, text, text) to authenticated;
alter publication supabase_realtime add table public.series_gym_results;