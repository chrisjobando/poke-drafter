-- Share the host's next gym with the existing member-only series and revision stream.
alter table public.series add column gym_preview jsonb;

create function public.share_gym_preview(
	target_id uuid, expected_revision integer, gym_label text, specialties text[],
	leader text, opponents integer[], cap integer default null
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
	preview jsonb;
	new_revision integer;
begin
	perform private.lock_host_series(target_id, expected_revision);
	if gym_label is null or char_length(gym_label) > 64 or leader is null or char_length(leader) > 64
		or cap not between 1 and 100
		or specialties is null or cardinality(specialties) > 2 or array_ndims(specialties) > 1
		or cardinality(specialties) <> (select count(distinct t) from unnest(specialties) t)
		or not specialties <@ array[
			'Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground',
			'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'
		]
		or opponents is null or cardinality(opponents) > 6 or array_ndims(opponents) > 1
		or exists (select from unnest(opponents) as opponent(id)
			where id is null or (id not between 1 and 1025 and id not in (10008, 10009, 10012, 10100)))
	then
		raise exception 'Invalid gym preview' using errcode = '22023';
	end if;
	preview := jsonb_build_object('label', btrim(gym_label), 'types', specialties,
		'leader', nullif(btrim(leader), ''), 'levelCap', cap, 'team', opponents);
	update public.series set gym_preview = preview, revision = revision + 1
		where id = target_id and gym_preview is distinct from preview
		returning revision into new_revision;
	return coalesce(new_revision, expected_revision);
end;
$$;

revoke execute on function public.share_gym_preview(uuid, integer, text, text[], text, integer[], integer)
	from public, anon;
grant execute on function public.share_gym_preview(uuid, integer, text, text[], text, integer[], integer)
	to authenticated;

-- Both start commands set status (including active -> active), as does finish_series.
create function private.clear_gym_preview() returns trigger language plpgsql set search_path = ''
as $$
begin
	new.gym_preview := null;
	return new;
end;
$$;

create trigger clear_gym_preview before update of status on public.series
	for each row execute function private.clear_gym_preview();