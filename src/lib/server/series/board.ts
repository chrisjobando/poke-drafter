import { error } from '@sveltejs/kit';
import { z } from 'zod';
import type { DraftPick } from '#lib/components/store/pokemonSelectionStore.svelte.ts';
import type { TeamPokemon } from '#lib/db/schema/DatabaseTypes.ts';
import { PortraitSchema } from '#lib/db/schema/PortraitSchema.ts';
import { catalog, spriteUrl } from '#lib/series/catalog.ts';
import { GymOutcome, ScoutingSnapshot } from '#lib/db/schema/SeriesSchema.ts';
import { requireTrainer } from './lobby.ts';

const turn = z.object({
	number: z.int().positive(),
	round: z.int().positive(),
	trainer: z.uuid(),
	species: z.int().positive()
});
const snapshot = z.object({
	name: z.string(),
	label: z.string(),
	position: z.int().positive(),
	revision: z.int().positive(),
	complete: z.boolean(),
	paused: z.boolean(),
	host: z.uuid(),
	scouting: ScoutingSnapshot.optional(),
	members: z.array(
		z.object({
			id: z.uuid(),
			name: z.string(),
			outcome: GymOutcome,
			portrait: PortraitSchema.nullish()
		})
	),
	turns: z.array(turn.extend({ species: turn.shape.species.nullable() })),
	previous: z.array(turn.extend({ gym: z.string(), position: z.int().positive() }))
});

export function projectBoard(input: unknown, viewerId: string) {
	const { members, turns, previous, ...gym } = snapshot.parse(input);
	const teams = new Map(
		members.map(({ id, name, outcome, portrait }) => {
			const teamPokemonData: (TeamPokemon & { pickNumber: number })[] = [];
			return [id, { trainerData: { id, display_name: name, portrait }, teamPokemonData, outcome }];
		})
	);
	function team(id: string) {
		const found = teams.get(id);
		if (!found) throw new Error('Unknown series member in gym snapshot');
		return found;
	}

	const drafted = new Map<string, DraftPick>();
	function record(pick: z.infer<typeof turn>, priorGym?: string) {
		const entry = catalog.get(pick.species);
		if (!entry) throw new Error('Unknown species in gym snapshot');
		const owner = team(pick.trainer);
		const avatar_url = spriteUrl(entry.id);
		drafted.set(entry.name, {
			trainer: owner.trainerData.display_name,
			mine: pick.trainer === viewerId,
			round: pick.round,
			pick: pick.number,
			gym: priorGym
		});
		if (!priorGym)
			owner.teamPokemonData.push({
				name: entry.name,
				type: entry.type,
				avatar_url,
				pickNumber: pick.number
			});
		return {
			name: entry.name,
			trainer: owner.trainerData.display_name,
			mine: pick.trainer === viewerId,
			number: pick.number,
			avatar_url
		};
	}
	for (const pick of previous) record(pick, `Gym ${pick.position}: ${pick.gym}`);
	let last;
	for (const slot of turns) {
		if (slot.species !== null) last = record({ ...slot, species: slot.species });
	}
	const index = turns.findIndex((slot) => slot.species === null);
	const current = index < 0 ? null : turns[index];
	const next = current && turns[index + 1];
	const nextSlot =
		current && !gym.paused
			? turns.find(
					(slot) =>
						slot.number > current.number && slot.trainer === viewerId && slot.species === null
				)
			: undefined;
	const round = current?.round ?? turns.at(-1)?.round;
	const order = turns
		.filter((slot) => slot.round === round)
		.map((slot) => team(slot.trainer).trainerData);
	return {
		...gym,
		current: current && { ...current, name: team(current.trainer).trainerData.display_name },
		next: next ? team(next.trainer).trainerData.display_name : null,
		nextPickIn: nextSlot && current ? nextSlot.number - current.number : null,
		order,
		isHost: gym.host === viewerId,
		myTurn: !gym.paused && current?.trainer === viewerId,
		mine: team(viewerId),
		// Keep the cards in their original seats as each round reverses.
		others: turns
			.filter((slot) => slot.round === 1 && slot.trainer !== viewerId)
			.map((slot) => team(slot.trainer)),
		total: turns.length,
		last,
		drafted
	};
}

export async function getBoard(locals: App.Locals, seriesId: string, gymId: string) {
	const viewer = await requireTrainer(locals);
	if (!z.uuid().safeParse(seriesId).success || !z.uuid().safeParse(gymId).success) {
		error(404, 'Gym not found.');
	}
	const { data, error: failure } = await locals.supabase.rpc('series_gym_board', {
		target_id: seriesId,
		target_gym: gymId
	});
	if (failure) {
		console.error('Loading gym failed', failure.code);
		error(500, 'Could not load this gym.');
	}
	if (!data) error(404, 'Gym not found.');
	const board = projectBoard(data, viewer);
	return { ...board, drafted: board.myTurn ? board.drafted : undefined, seriesId, gymId };
}
