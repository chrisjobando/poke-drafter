import { fail } from '@sveltejs/kit';
import type { EvolutionStage } from '#lib/db/schema/DatabaseTypes.ts';
import { SpeciesName } from '#lib/db/schema/SeriesSchema.ts';
import { fault, success } from '#lib/db/utils.ts';
import { findSpecies } from '#lib/series/catalog.ts';
import { getPokemonDetails } from '#lib/server/pokeapi.ts';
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
}
