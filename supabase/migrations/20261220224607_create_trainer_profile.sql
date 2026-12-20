-- Create the trainer and portrait together so an interrupted signup cannot lose the chosen look.
create function public.create_trainer_profile(trainer_name text, portrait jsonb)
	returns void language plpgsql security invoker set search_path = ''
as $$
declare
	owner_id uuid;
begin
	if trainer_name is null or char_length(btrim(trainer_name)) not between 1 and 16 then
		raise exception 'Invalid name' using errcode = '22023';
	end if;

	-- A second submission must not replace a profile created in another tab.
	insert into public.trainers (auth_id, display_name)
	values ((select auth.uid()), btrim(trainer_name))
	on conflict (auth_id) do nothing
	returning id into owner_id;

	if found then
		insert into public.trainer_portraits (trainer_id, appearance) values (owner_id, portrait);
	end if;
end;
$$;

revoke execute on function public.create_trainer_profile(text, jsonb) from public, anon;
grant execute on function public.create_trainer_profile(text, jsonb) to authenticated;