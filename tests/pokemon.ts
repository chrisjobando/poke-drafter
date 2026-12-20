import { findSpecies } from '#lib/series/catalog.ts';

export async function getPokemonDetails(name: string) {
	const species = findSpecies(name);
	if (!species) throw new Error('Unknown test species');
	return { name, type: species.type, avatar_url: null, evolutionFamily: null, weakness: [] };
}
