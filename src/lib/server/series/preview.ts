import { fail } from '@sveltejs/kit';
import { PokenodeError } from 'pokenode-ts';
import type { EvolutionStage, IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
import { SpeciesName } from '#lib/db/schema/SeriesSchema.ts';
import { fault, success } from '#lib/db/utils.ts';
import { findSpecies, spriteUrl } from '#lib/series/catalog.ts';
import { getPokemonDetails } from '#lib/server/pokeapi.ts';
import { getWeaknesses } from '#lib/typeChart.ts';
import { capitalizeFirstLetter } from '#lib/utils.ts';
import { requireTrainer } from './lobby.ts';

function labelFamily(stage: EvolutionStage): EvolutionStage {
	return {
		...stage,
		name: findSpecies(stage.name)?.name ?? stage.name,
		next: stage.next.map(labelFamily)
	};
}

export async function previewPokemon(
	locals: App.Locals,
	request: Request,
	seriesId: string,
	gymId?: string
) {
	await requireTrainer(locals);
	const input = SpeciesName.safeParse((await request.formData()).get('pokemon_name'));
	const species = input.success && findSpecies(input.data);
	if (!species) return fail(400, fault('Choose a species in the Pokédex.'));
	const { data, error } = gymId
		? await locals.supabase
				.from('series_gyms')
				.select('id')
				.eq('series_id', seriesId)
				.eq('id', gymId)
				.maybeSingle()
		: await locals.supabase.from('series').select('id').eq('id', seriesId).maybeSingle();
	if (error) {
		console.error('Checking series access failed', error.code);
		return fail(500, fault('Could not check series access.'));
	}
	if (!data) return fail(404, fault(gymId ? 'Gym not found.' : 'Series not found.'));

	let details: IPokemonDetails;
	try {
		details = await getPokemonDetails(species.name);
	} catch (cause) {
		// pokenode-ts wraps HTTP errors but passes Node's fetch failures through unchanged.
		const transportFailure =
			cause instanceof TypeError &&
			cause.message === 'fetch failed' &&
			cause.cause instanceof Error;
		if (!PokenodeError.isPokenodeError(cause) && !transportFailure) throw cause;

		const selectedPokemon: IPokemonDetails = {
			name: species.name,
			type: species.type,
			weakness: getWeaknesses(species.type).map(capitalizeFirstLetter),
			// The sprite is served apart from the API, so it can still load.
			avatar_url: spriteUrl(species.id),
			evolutionFamily: null
		};
		return success('Basic preview. Live details are unavailable.', {
			selectedPokemon,
			detailStatus: 'basic' as const
		});
	}
	return success('', {
		selectedPokemon: {
			...details,
			name: species.name,
			evolutionFamily: details.evolutionFamily && labelFamily(details.evolutionFamily)
		}
	});
}
