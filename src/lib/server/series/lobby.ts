import { error, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { TEAM_SIZE } from '#lib/constants.ts';
import { catalog } from '#lib/series/catalog.ts';
import { LobbyPreview } from '#lib/db/schema/SeriesSchema.ts';
import type { DraftPick } from '#lib/components/store/pokemonSelectionStore.svelte.ts';

export async function requireTrainer(locals: App.Locals, invite?: string) {
	const suffix = invite ? `?invite=${invite}` : '';
	if (!(await locals.getClaims())) redirect(303, `/auth/signin${suffix}`);
	const trainer = await locals.getTrainer();
	if (!trainer) redirect(303, `/auth/create-profile${suffix}`);
	return trainer.id;
}

export async function listSeries(locals: App.Locals) {
	const viewerId = await requireTrainer(locals);
	const { data, error: failure } = await locals.supabase
		.from('series')
		.select('id, name, host_id, status, series_members(count)')
		.order('created_at', { ascending: false });
	if (failure) {
		console.error('Loading series failed', failure.code);
		error(500, 'Could not load your series.');
	}
	return data.map((item) => ({
		id: item.id,
		name: item.name,
		status: item.status,
		isHost: item.host_id === viewerId,
		count: item.series_members[0].count
	}));
}

export async function getLobby(locals: App.Locals, id: string, origin: string) {
	const viewerId = await requireTrainer(locals);
	if (!z.uuid().safeParse(id).success) error(404, 'Series not found.');
	const { data, error: failure } = await locals.supabase
		.from('series')
		.select(
			'id, name, host_id, status, revision, gym_preview, series_members(trainer_id, display_name, joined_at), series_gyms(id, position, label, completed_at)'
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
	const gyms = data.series_gyms.sort((a, b) => b.position - a.position);
	const needed = data.series_members.length * TEAM_SIZE;
	const waiting = data.status !== 'complete' && gyms.every((gym) => gym.completed_at);
	const drafted = new Map<string, DraftPick>();
	if (waiting && gyms.length) {
		const { data: history, error: historyError } = await locals.supabase
			.from('series_gyms')
			.select('position, label, series_turns(species_id, trainer_id, round_number, turn_number)')
			.eq('series_id', id)
			.not('completed_at', 'is', null);
		if (historyError) {
			console.error('Loading earlier picks failed', historyError.code);
			error(500, 'Could not load earlier picks.');
		}
		const trainers = new Map(data.series_members.map((m) => [m.trainer_id, m.display_name]));
		for (const gym of history) {
			for (const turn of gym.series_turns) {
				const species = turn.species_id && catalog.get(turn.species_id);
				const trainer = trainers.get(turn.trainer_id);
				if (!species || !trainer) error(500, 'Invalid pick in gym history.');
				drafted.set(species.name, {
					trainer,
					mine: turn.trainer_id === viewerId,
					round: turn.round_number,
					pick: turn.turn_number,
					gym: `Gym ${gym.position}: ${gym.label}`
				});
			}
		}
	}
	return {
		id,
		viewerId,
		waiting,
		drafted,
		preview: data.gym_preview === null ? undefined : LobbyPreview.parse(data.gym_preview),
		name: data.name,
		status: data.status,
		revision: data.revision,
		isHost: data.host_id === viewerId,
		gyms,
		needed,
		remaining: catalog.size - gyms.filter((gym) => gym.completed_at).length * needed,
		inviteUrl,
		members: data.series_members
			.sort((a, b) => a.joined_at.localeCompare(b.joined_at))
			.map((member) => ({
				id: member.trainer_id,
				name: member.display_name,
				host: member.trainer_id === data.host_id,
				you: member.trainer_id === viewerId
			}))
	};
}
