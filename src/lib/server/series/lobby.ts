import { error, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { TEAM_SIZE } from '#lib/constants.ts';
import { seriesProgress } from '#lib/series/progress.ts';
import { LobbyPreview } from '#lib/db/schema/SeriesSchema.ts';
import { PortraitSchema } from '#lib/db/schema/PortraitSchema.ts';

export async function requireProfile(locals: App.Locals, invite?: string) {
	const suffix = invite ? `?invite=${invite}` : '';
	if (!(await locals.getClaims())) redirect(303, `/auth/signin${suffix}`);
	const trainer = await locals.getTrainer();
	if (!trainer) redirect(303, `/auth/create-profile${suffix}`);
	return trainer;
}

export async function requireTrainer(locals: App.Locals, invite?: string) {
	return (await requireProfile(locals, invite)).id;
}

export async function listSeries(locals: App.Locals) {
	const viewerId = await requireTrainer(locals);
	const { data, error: failure } = await locals.supabase.rpc('series_overview');
	if (failure) {
		console.error('Loading series failed', failure.code);
		error(500, 'Could not load your series.');
	}
	return data.map((item) => ({
		id: item.id,
		name: item.name,
		status: item.status,
		revision: item.revision,
		archived: item.archived,
		myTurn: item.my_turn,
		turnNumber: item.turn_number,
		paused: item.paused,
		isHost: item.host_id === viewerId,
		count: item.member_count
	}));
}

export async function getLobby(locals: App.Locals, id: string, origin: string) {
	const viewerId = await requireTrainer(locals);
	if (!z.uuid().safeParse(id).success) error(404, 'Series not found.');
	const { data, error: failure } = await locals.supabase
		.from('series')
		.select(
			`id, name, host_id, status, archived, revision, gym_preview,
			series_members(trainer_id, display_name, joined_at, trainers(trainer_portraits(appearance))),
			series_gyms(id, position, label, gym_types, completed_at, paused,
				series_gym_results(trainer_id, outcome),
				series_turns(species_id, trainer_id, round_number, turn_number))`
		)
		.eq('id', id)
		.maybeSingle();
	if (failure) {
		console.error('Loading lobby failed', failure.code);
		error(500, 'Could not load the lobby.');
	}
	if (!data) error(404, 'Series not found.');

	let inviteUrl: string | null = null;
	if (data.host_id === viewerId && data.status === 'lobby') {
		const { data: code, error: inviteError } = await locals.supabase.rpc('series_invite_code', {
			target_id: id
		});
		if (inviteError || !code) {
			console.error('Loading invite failed', inviteError?.code);
			error(500, 'Could not load your invitation.');
		}
		inviteUrl = `${origin}/join/${code}`;
	}
	const { members, gyms, drafted, remaining } = seriesProgress(
		data.series_members.map(({ trainers, ...member }) => ({
			...member,
			portrait: PortraitSchema.nullish().parse(trainers?.trainer_portraits?.appearance)
		})),
		data.series_gyms,
		viewerId,
		data.host_id
	);
	const needed = data.series_members.length * TEAM_SIZE;
	const waiting = data.status !== 'complete' && gyms.every((gym) => gym.completed_at);
	return {
		id,
		viewerId,
		waiting,
		drafted: waiting ? drafted : undefined,
		preview: data.gym_preview === null ? undefined : LobbyPreview.parse(data.gym_preview),
		name: data.name,
		status: data.status,
		archived: data.archived,
		revision: data.revision,
		isHost: data.host_id === viewerId,
		gyms,
		needed,
		remaining,
		inviteUrl,
		members
	};
}
