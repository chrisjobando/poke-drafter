import { fail } from '@sveltejs/kit';
import type { EvolutionStage } from '#lib/db/schema/DatabaseTypes.ts';
import { SeriesPick, SpeciesName } from '#lib/db/schema/SeriesSchema.ts';
import { fault, success } from '#lib/db/utils.ts';
import { findSpecies } from '#lib/series/catalog.ts';
import { getPokemonDetails } from '#lib/server/pokeapi.ts';
import { getBoard } from '#lib/server/series/board.ts';
import { requireTrainer } from '#lib/server/series/lobby.ts';
import type { Actions } from './$types.js';

export const load = async ({ locals, params, depends }) => {
	depends(`series:${params.seriesId}`);
	return { board: await getBoard(locals, params.seriesId, params.gymId) };
};

function labelFamily(stage: EvolutionStage): EvolutionStage {
	return { name: findSpecies(stage.name)?.name ?? stage.name, next: stage.next.map(labelFamily) };
}

export const actions: Actions = {
	previewPokemon: async ({ locals, params, request }) => {
		await requireTrainer(locals);
		const input = SpeciesName.safeParse((await request.formData()).get('pokemon_name'));
		const species = input.success && findSpecies(input.data);
		if (!species) return fail(400, fault('Choose a species in the Pokédex.'));
		const { data, error } = await locals.supabase
			.from('series_gyms')
			.select('id')
			.eq('series_id', params.seriesId)
			.eq('id', params.gymId)
			.maybeSingle();
		if (error) {
			console.error('Checking gym failed', error.code);
			return fail(500, fault('Could not check this gym.'));
		}
		if (!data) return fail(404, fault('Gym not found.'));
		try {
			const details = await getPokemonDetails(species.name);
			return success('', {
				selectedPokemon: {
					...details,
					name: species.name,
					evolutionFamily: details.evolutionFamily && labelFamily(details.evolutionFamily)
				}
			});
		} catch (cause) {
			console.error('Loading series preview failed', cause);
			return fail(502, fault('Could not load this Pokémon. Try again.'));
		}
	},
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
