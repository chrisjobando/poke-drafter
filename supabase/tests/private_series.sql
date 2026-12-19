-- Run on a disposable local database after applying all migrations. No hosted data required.
begin;
insert into auth.users (id) values
	('00000000-0000-4000-8000-000000000001'),
	('00000000-0000-4000-8000-000000000002'),
	('00000000-0000-4000-8000-000000000003');
insert into public.trainers (display_name, auth_id) values
	('Ada', '00000000-0000-4000-8000-000000000001'),
	('Ben', '00000000-0000-4000-8000-000000000002'),
	('Cam', '00000000-0000-4000-8000-000000000003');

set local role authenticated;
do $$
declare
	first_id uuid;
	second_id uuid;
	original text;
	replacement text;
begin
	perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
	first_id := public.create_series('Summit');
	assert (select count(*) from public.series_members where series_id = first_id) = 1;
	original := public.series_invite_code(first_id);
	assert public.series_invite_code(first_id) = original;
	assert not has_table_privilege('authenticated', 'public.series_members', 'INSERT');
	assert not has_function_privilege('anon', 'public.join_series(text)', 'EXECUTE');

	perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
	second_id := public.create_series('Harbor');
	assert not exists (select from public.series where id = first_id);
	assert not exists (select from public.series_members where series_id = first_id);
	assert public.preview_series_invite(original) = 'Summit';
	assert public.join_series(original) = first_id;
	assert public.join_series(original) = first_id;
	assert (select count(*) from public.series_members where series_id = first_id) = 2;
	assert (select revision from public.series where id = first_id) = 2;
	begin
		perform public.series_invite_code(first_id, true);
		raise exception 'Member replaced host link';
	exception when insufficient_privilege then null;
	end;

	perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
	assert not exists (select from public.series where id = second_id);
	replacement := public.series_invite_code(first_id, true);
	assert original <> replacement;
	assert (select count(*) from public.series_members where series_id = first_id) = 2;

	perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);
	assert public.preview_series_invite(original) is null;
	begin
		perform public.join_series(original);
		raise exception 'Replaced link still works';
	exception when no_data_found then null;
	end;
	assert public.join_series(replacement) = first_id;
	assert (select count(*) from public.series_members) = 3;
end;
$$;
rollback;
