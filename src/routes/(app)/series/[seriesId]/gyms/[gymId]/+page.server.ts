import { fail } from '@sveltejs/kit';
import { DraftControl, RecordGymResult, SeriesPick } from '#lib/db/schema/SeriesSchema.ts';
import { fault, success } from '#lib/db/utils.ts';
import { findSpecies } from '#lib/series/catalog.ts';
import { previewPokemon } from '#lib/server/series/preview.ts';
import { getBoard } from '#lib/server/series/board.ts';
import { requireTrainer } from '#lib/server/series/lobby.ts';
import type { Actions } from './$types.js';

export const load = async ({ locals, params, depends }) => {
	depends(`series:${params.seriesId}`);
	return { board: await getBoard(locals, params.seriesId, params.gymId) };
};

export const actions: Actions = {
	control: async ({ locals, params, request }) => {
		await requireTrainer(locals);
		const input = DraftControl.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, fault('Refresh the draft and try again.'));
		const { data, error } = await locals.supabase.rpc('control_series_draft', {
			target_id: params.seriesId,
			target_gym: params.gymId,
			command: input.data.command,
			expected_revision: input.data.revision
		});
		if (error?.code === '42501') return fail(403, fault('Only the host can control the draft.'));
		if (error?.code === '40001' || error?.code === '22023')
			return fail(409, fault('The draft changed. Check the latest turn before trying again.'));
		if (error || !data) {
			console.error('Changing draft state failed', error?.code);
			return fail(500, fault('Could not update the draft. Try again.'));
		}
		return success('', { revision: data });
	},
	result: async ({ locals, params, request }) => {
		await requireTrainer(locals);
		const input = RecordGymResult.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, fault('Choose a trainer and a valid result.'));
		const { trainer, expected, outcome } = input.data;
		const { error } = await locals.supabase.rpc('record_gym_result', {
			target_id: params.seriesId,
			target_gym: params.gymId,
			target_trainer: trainer,
			expected_outcome: expected,
			result: outcome
		});
		if (error?.code === '42501') return fail(403, fault('Only the host can record results.'));
		if (error?.code === '40001')
			return fail(409, fault('The result changed. Check the latest result before trying again.'));
		if (error?.code === '22023')
			return fail(400, fault('Choose a trainer from a completed draft.'));
		if (error) {
			console.error('Recording gym result failed', error.code);
			return fail(500, fault('Could not save this result. Try again.'));
		}
		return success('Result saved.', { trainer, outcome });
	},
	previewPokemon: ({ locals, params, request }) =>
		previewPokemon(locals, request, params.seriesId, params.gymId),
	draftPokemon: async ({ locals, params, request }) => {
		await requireTrainer(locals);
		const input = SeriesPick.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, fault('Choose a Pokémon on the current turn.'));
		const species = findSpecies(input.data.pokemon_name);
		if (!species) return fail(400, fault('Choose a species in the Pokédex.'));
		const { data, error } = await locals.supabase.rpc('pick_series_species', {
			target_id: params.seriesId,
			target_gym: params.gymId,
			expected_revision: input.data.revision,
			expected_turn: input.data.turn,
			species: species.id
		});
		if (error?.code === '23505')
			return fail(409, fault('That species has already been picked in this series.'));
		if (error?.code === '40001')
			return fail(409, fault('The turn changed. Check the updated board.'));
		if (error?.code === '42501') return fail(403, fault('You cannot pick on this turn.'));
		if (error || !data) {
			console.error('Series pick failed', error?.code);
			return fail(500, fault('Could not save this pick. Try again.'));
		}
		return success('', { revision: data });
	}
};
