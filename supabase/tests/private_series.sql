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
	portrait constant jsonb := '{"style":"Neutral","cut":"Braids","skin":"Honey","hair":"Rose","outfit":"Graphite"}';
begin
	perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
	perform public.save_trainer_profile('Ada', portrait);
	begin
		perform public.save_trainer_profile('Ada', portrait || '{"cut":"Unknown"}'::jsonb);
		raise exception 'Invalid portrait accepted';
	exception when check_violation then null;
	end;
	first_id := public.create_series('Summit');
	assert (public.series_lobby_snapshot(first_id)->'members'->0->'portrait')::jsonb = portrait;
	assert json_array_length(public.series_lobby_snapshot(first_id)->'gyms') = 0;
	assert not has_function_privilege('anon', 'public.series_lobby_snapshot(uuid)', 'EXECUTE');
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
	begin
		perform public.manage_series(first_id, 3, 'rename', 'Not mine');
		raise exception 'A guest renamed the series';
	exception when insufficient_privilege then null;
	end;
	perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
	assert public.manage_series(first_id, 3, 'rename', ' Summit II ') = 4;
	assert (select name = 'Summit II' and member_count = 3 and not my_turn
		from public.series_overview() where id = first_id);
	begin
		perform public.manage_series(first_id, 4, 'archive');
		raise exception 'Archived an unfinished series';
	exception when invalid_parameter_value then null;
	end;
	begin
		perform public.manage_series(first_id, 4, 'remove', member_id =>
			(select host_id from public.series where id = first_id));
		raise exception 'Removed the playing host';
	exception when invalid_parameter_value then null;
	end;
	begin
		perform public.manage_series(first_id, 3, 'rename', 'Stale');
		raise exception 'Stale rename accepted';
	exception when serialization_failure then null;
	end;
	assert public.manage_series(first_id, 4, 'remove', member_id =>
		(select trainer_id from public.series_members where series_id = first_id and display_name = 'Cam')) = 5;
	assert public.series_invite_code(first_id) <> replacement;
	assert (select member_count = 2 from public.series_overview() where id = first_id);
	perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);
	assert not exists (select from public.series_overview());
	assert public.preview_series_invite(replacement) is null;
	begin
		perform public.join_series(replacement);
		raise exception 'Removed trainer rejoined with the old invitation';
	exception when no_data_found then null;
	end;
end;
$$;
rollback;
