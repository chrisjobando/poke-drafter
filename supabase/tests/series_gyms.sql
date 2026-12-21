-- Rehearse a full gym, its history and a fresh gym on a disposable local database.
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
	ada constant text := '00000000-0000-4000-8000-000000000001';
	ben constant text := '00000000-0000-4000-8000-000000000002';
	cam constant text := '00000000-0000-4000-8000-000000000003';
	s uuid;
	g uuid;
	second_gym uuid;
	code text;
	players text[];
	rev integer := 3;
	snapshot jsonb;
	invalid_types text[];
	ada_id uuid;
	ben_id uuid;
	cam_id uuid;
begin
	perform set_config('request.jwt.claim.sub', ada, true);
	select id into strict ada_id from public.trainers where auth_id = ada::uuid;
	select id into strict ben_id from public.trainers where auth_id = ben::uuid;
	select id into strict cam_id from public.trainers where auth_id = cam::uuid;
	s := public.create_series('Circuit');
	code := public.series_invite_code(s);
	begin
		perform public.start_series_gym(s, 'Solo', 1);
		raise exception 'Started a solo gym';
	exception when invalid_parameter_value then null;
	end;
	perform set_config('request.jwt.claim.sub', ben, true);
	perform public.join_series(code);
	begin
		perform public.share_gym_preview(s, 2, 'Imposter', '{}', '', '{}');
		raise exception 'Member edited the preview';
	exception when insufficient_privilege then null;
	end;
	begin
		perform public.start_scouted_gym(s, 'Not host', 2, array['Fire']);
		raise exception 'Member started a scouted gym';
	exception when insufficient_privilege then null;
	end;
	begin
		perform public.start_series_gym(s, 'Not host', 2);
		raise exception 'Member started a gym';
	exception when insufficient_privilege then null;
	end;
	perform set_config('request.jwt.claim.sub', ada, true);
	begin
		perform public.share_gym_preview(s, 2, 'Invalid', array['Water', 'Water'], '', '{}');
		raise exception 'Invalid specialties reached the preview';
	exception when invalid_parameter_value then null;
	end;
	begin
		perform public.start_series_gym(s, 'Old roster', 1);
		raise exception 'Started with a stale roster';
	exception when serialization_failure then null;
	end;
	begin
		perform public.start_scouted_gym(s, 'Invalid', 2, array['Water'], 'Nereus', 101);
		raise exception 'Invalid cap was accepted';
	exception when check_violation then null;
	end;
	begin
		perform public.start_scouted_gym(s, 'Invalid', 2, array['Water'], 'Nereus', 50, array[1026]);
		raise exception 'Invalid opponent was accepted';
	exception when invalid_parameter_value then null;
	end;
	for invalid_types in values (array['Water', 'Water']), (array['Water', 'Ice', 'Fire']),
		(array['Unknown']), (array['Water', null]), (array[['Water', 'Ice']]) loop
		begin
			perform public.start_scouted_gym(s, 'Invalid', 2, invalid_types);
			raise exception 'Invalid gym specialties accepted: %', invalid_types;
		exception when check_violation then null;
		end;
	end loop;
	assert (select revision = 2 and status = 'lobby' from public.series where id = s);
	assert not exists (select from public.series_gyms where series_id = s);
	rev := public.share_gym_preview(s, 2, '', array['Ice'], 'Frostine', array[131], 45);
	assert rev = 3;
	assert public.share_gym_preview(s, rev, '', array['Ice'], 'Frostine', array[131], 45) = rev;
	assert not exists (select from public.series_turns where series_id = s);
	begin
		perform public.share_gym_preview(s, 2, 'Stale', '{}', '', '{}');
		raise exception 'Overwrote a newer preview';
	exception when serialization_failure then null;
	end;
	perform set_config('request.jwt.claim.sub', cam, true);
	assert not exists (select gym_preview from public.series where id = s);
	perform set_config('request.jwt.claim.sub', ben, true);
	assert (select gym_preview from public.series where id = s) =
		'{"label":"","types":["Ice"],"leader":"Frostine","levelCap":45,"team":[131]}'::jsonb;
	perform set_config('request.jwt.claim.sub', ada, true);
	-- Include a draftable species on the opposing team. It must still be a legal first pick.
	g := public.start_scouted_gym(s, 'Pewter', rev, array['Water', 'Ice'], 'Nereus', 50, array[1, 260, 10009]);
	rev := rev + 1;
	assert (select gym_preview is null from public.series where id = s);
	begin
		perform public.share_gym_preview(s, rev, 'Late', '{}', '', '{}');
		raise exception 'Preview updated during a live gym';
	exception when serialization_failure then null;
	end;
	assert public.series_gym_board(s, g)->'scouting' =
		'{"types":["Water","Ice"],"leader":"Nereus","levelCap":50,"team":[1,260,10009]}'::jsonb;
	assert not has_table_privilege('authenticated', 'public.series_turns', 'UPDATE');
	assert not has_function_privilege('anon', 'public.start_series_gym(uuid,text,integer)', 'EXECUTE');
	assert (select count(*) from public.series_turns where gym_id = g) = 12;
	assert not has_table_privilege('authenticated', 'public.series_gym_results', 'UPDATE');
	begin
		perform public.record_gym_result(s, g, ada_id, 'pending', 'win');
		raise exception 'Recorded a battle before the draft finished';
	exception when invalid_parameter_value then null;
	end;
	assert (select count(*) from public.series_turns where gym_id = g and trainer_id =
		(select id from public.trainers where auth_id = ada::uuid)) = 6;
	select array_agg(p.auth_id::text order by t.turn_number) into players
	from public.series_turns t join public.trainers p on t.trainer_id = p.id where t.gym_id = g;
	assert players[1] <> players[2] and players[2] = players[3] and players[1] = players[4];
	begin
		perform public.finish_series(s, rev);
		raise exception 'Ended a live gym';
	exception when serialization_failure then null;
	end;
	perform set_config('request.jwt.claim.sub', cam, true);
	assert public.series_gym_board(s, g) is null;
	assert not exists (select from public.series_turns where gym_id = g);
	assert public.preview_series_invite(code) is null;
	begin
		perform public.join_series(code);
		raise exception 'Joined after the start';
	exception when no_data_found then null;
	end;

	perform set_config('request.jwt.claim.sub', players[2], true);
	begin
		perform public.pick_series_species(s, g, 1, rev, 1);
		raise exception 'Wrong trainer picked';
	exception when insufficient_privilege then null;
	end;
	for i in 1..12 loop
		perform set_config('request.jwt.claim.sub', players[i], true);
		if i = 3 then
			begin
				perform public.pick_series_species(s, g, 2, rev - 1, 25);
				raise exception 'Retry consumed the reversal';
			exception when serialization_failure then null;
			end;
			begin
				perform public.pick_series_species(s, g, 2, rev, 25);
				raise exception 'Old turn consumed the reversal';
			exception when serialization_failure then null;
			end;
		end if;
		rev := public.pick_series_species(s, g, i, rev, i);
		assert rev = 4 + i;
	end loop;
	snapshot := public.series_gym_board(s, g);
	assert (snapshot->>'complete')::boolean and jsonb_array_length(snapshot->'turns') = 12;
	perform set_config('request.jwt.claim.sub', ben, true);
	begin
		perform public.record_gym_result(s, g, ben_id, 'pending', 'win');
		raise exception 'A non-host awarded a badge';
	exception when insufficient_privilege then null;
	end;
	perform set_config('request.jwt.claim.sub', ada, true);
	begin
		perform public.record_gym_result(s, g, cam_id, 'pending', 'win');
		raise exception 'Recorded a result for a nonmember';
	exception when invalid_parameter_value then null;
	end;
	perform public.record_gym_result(s, g, ada_id, 'pending', 'win');
	perform public.record_gym_result(s, g, ben_id, 'pending', 'loss');
	begin
		perform public.record_gym_result(s, g, ben_id, 'pending', 'win');
		raise exception 'Stale edit overwrote a result';
	exception when serialization_failure then null;
	end;
	perform set_config('request.jwt.claim.sub', cam, true);
	assert not exists (select from public.series_gym_results where gym_id = g);
	assert public.series_lobby_snapshot(s) is null;
	perform set_config('request.jwt.claim.sub', ben, true);
	assert (select count(*) from public.series_gym_results where gym_id = g) = 2;
	assert (select outcome from public.series_gym_results where gym_id = g and trainer_id = ben_id) = 'loss';
	perform set_config('request.jwt.claim.sub', ada, true);
	rev := public.share_gym_preview(s, rev, 'Second gym', '{}', '', '{}');
	second_gym := public.start_series_gym(s, 'Pewter', rev);
	assert (select gym_preview is null from public.series where id = s);
	assert second_gym <> g;
	perform public.record_gym_result(s, g, ben_id, 'loss', 'win');
	assert (select count(*) from public.series_gym_results where gym_id = g and outcome = 'win') = 2;
	assert not exists (select from public.series_gym_results where gym_id = second_gym);
	assert (select count(*) from public.series_turns where gym_id = second_gym and species_id is null) = 12;
	assert jsonb_array_length(public.series_gym_board(s, second_gym)->'previous') = 12;
	assert (public.series_lobby_snapshot(s)->'gyms'->0->>'id')::uuid = second_gym;
	assert public.series_lobby_snapshot(s)->'gyms'->1->'results'->>ben_id::text = 'win';
	assert (select bool_and(
		(lobby->'members'->((slot->>2)::integer)->>'trainer_id')::uuid = t.trainer_id
		and (slot->>1)::integer = t.round_number
		and (slot->>3)::integer = t.species_id
	) and count(*) = 12
	from public.series_lobby_snapshot(s) as lobby,
		lateral json_array_elements(lobby->'gyms'->1->'turns') as slot
		join public.series_turns t on t.gym_id = g and t.turn_number = (slot->>0)::integer);
	assert public.series_gym_board(s, g)->'turns' = snapshot->'turns';
	assert public.series_gym_board(s, g)->'scouting' = snapshot->'scouting';
	assert public.series_gym_board(s, second_gym)->'scouting'->'team' = '[]'::jsonb;
	assert public.series_gym_board(s, second_gym)->'scouting'->'types' = '[]'::jsonb;
	rev := rev + 1;
	for i in 1..12 loop
		perform set_config('request.jwt.claim.sub', p.auth_id::text, true)
			from public.series_turns t join public.trainers p on t.trainer_id = p.id
			where t.gym_id = second_gym and t.turn_number = i;
		if i = 1 then
			begin
				perform public.pick_series_species(s, second_gym, i, rev, 1);
				raise exception 'Repeated a previous species';
			exception when unique_violation then null;
			end;
		end if;
		rev := public.pick_series_species(s, second_gym, i, rev, i + 12);
	end loop;
	perform set_config('request.jwt.claim.sub', ada, true);
	rev := public.share_gym_preview(s, rev, 'Cancelled', '{}', '', '{}');
	perform public.finish_series(s, rev);
	assert (select gym_preview is null from public.series where id = s);
	assert (select status from public.series where id = s) = 'complete';
	rev := public.manage_series(s, rev + 1, 'archive');
	perform set_config('request.jwt.claim.sub', ben, true);
	assert (select archived and not my_turn from public.series_overview() where id = s);
	begin
		perform public.manage_series(s, rev, 'restore');
		raise exception 'Guest restored an archived series';
	exception when insufficient_privilege then null;
	end;
	perform set_config('request.jwt.claim.sub', ada, true);
	rev := public.manage_series(s, rev, 'restore');
	assert (select not archived and status = 'complete' from public.series_overview() where id = s);
	perform public.record_gym_result(s, g, ada_id, 'win', 'pending');
	assert (select count(*) from public.series_gym_results where gym_id = g and outcome = 'win') = 1;
	assert public.series_gym_board(s, g)->'turns' = snapshot->'turns';
	begin
		perform public.start_series_gym(s, 'Closed', rev);
		raise exception 'Reopened a completed series';
	exception when serialization_failure then null;
	end;

	-- A separate three-trainer series can use the same species and has its own schedule.
	s := public.create_series('Other group');
	code := public.series_invite_code(s);
	perform set_config('request.jwt.claim.sub', ben, true);
	perform public.join_series(code);
	perform set_config('request.jwt.claim.sub', cam, true);
	perform public.join_series(code);
	perform set_config('request.jwt.claim.sub', ada, true);
	g := public.start_scouted_gym(s, 'Pewter', 3, array['Rock']);
	assert public.series_gym_board(s, g)->'scouting'->'types' = '["Rock"]'::jsonb;
	select array_agg(p.auth_id::text order by t.turn_number) into players
	from public.series_turns t join public.trainers p on t.trainer_id = p.id where t.gym_id = g;
	assert cardinality(players) = 18;
	assert players[1:6] = array[players[1], players[2], players[3], players[3], players[2], players[1]];
	assert players[1:6] = players[7:12] and players[1:6] = players[13:18];
	perform set_config('request.jwt.claim.sub', players[1], true);
	assert (select my_turn and turn_number = 1 from public.series_overview() where id = s);
	begin
		perform public.pick_series_species(s, g, 1, 4, 10001);
		raise exception 'Accepted a form ID';
	exception when invalid_parameter_value then null;
	end;
	begin
		perform public.pick_series_species(s, second_gym, 1, 4, 1);
		raise exception 'Accepted a gym from another series';
	exception when serialization_failure then null;
	end;
	assert public.pick_series_species(s, g, 1, 4, 1) = 5;
	assert (select not my_turn from public.series_overview() where id = s);
	perform set_config('request.jwt.claim.sub', ben, true);
	begin
		perform public.control_series_draft(s, g, 5, 'pause');
		raise exception 'Member paused the draft';
	exception when insufficient_privilege then null;
	end;
	perform set_config('request.jwt.claim.sub', ada, true);
	begin
		perform public.manage_series(s, 5, 'remove', member_id => ben_id);
		raise exception 'Member removed during a live draft';
	exception when invalid_parameter_value then null;
	end;
	begin
		perform public.control_series_draft(s, g, 5, 'undo');
		raise exception 'Undid a pick without pausing';
	exception when invalid_parameter_value then null;
	end;
	begin
		perform public.control_series_draft(s, second_gym, 5, 'pause');
		raise exception 'Paused a different gym';
	exception when serialization_failure then null;
	end;
	perform set_config('request.jwt.claim.sub', players[2], true);
	rev := public.pick_series_species(s, g, 2, 5, 25);
	perform set_config('request.jwt.claim.sub', ada, true);
	rev := public.control_series_draft(s, g, rev, 'pause');
	assert rev = 7 and (public.series_gym_board(s, g)->>'paused')::boolean;
	perform set_config('request.jwt.claim.sub', players[3], true);
	assert (select paused and not my_turn from public.series_overview() where id = s);
	begin
		perform public.pick_series_species(s, g, 3, rev, 26);
		raise exception 'Assigned player picked while paused';
	exception when serialization_failure then null;
	end;
	perform set_config('request.jwt.claim.sub', ada, true);
	rev := public.control_series_draft(s, g, rev, 'undo');
	assert (public.series_gym_board(s, g)->>'paused')::boolean;
	assert (select species_id = 1 from public.series_turns where gym_id = g and turn_number = 1);
	assert (select species_id is null and picked_at is null from public.series_turns
		where gym_id = g and turn_number = 2);
	begin
		perform public.control_series_draft(s, g, rev - 1, 'undo');
		raise exception 'Repeated submission removed another pick';
	exception when serialization_failure then null;
	end;
	rev := public.control_series_draft(s, g, rev, 'resume');
	assert rev = 9 and not (public.series_gym_board(s, g)->>'paused')::boolean;
	perform set_config('request.jwt.claim.sub', players[2], true);
	assert (select not paused and my_turn and turn_number = 2 from public.series_overview() where id = s);
	assert public.pick_series_species(s, g, 2, rev, 25) = 10;
end;
$$;
rollback;
