import { MainClient } from 'pokenode-ts';
import type { ChainLink } from 'pokenode-ts';

import { getWeaknesses } from '#lib/typeChart.ts';
import { capitalizeFirstLetter } from '#lib/utils.ts';
import type { EvolutionStage, IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';

// Module scope so warm server instances reuse pokenode-ts's response cache
const api = new MainClient();

/** Converts a display name ("Mr. Mime", "Nidoran♀", "Flabébé") to a PokeAPI species slug */
export function toPokeApiSlug(name: string) {
	return name
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/♀/g, '-f')
		.replace(/♂/g, '-m')
		.replace(/['.:]/g, '')
		.trim()
		.replace(/\s+/g, '-');
}

export function evolutionFamily(chain: ChainLink): EvolutionStage {
	return { name: chain.species.name, next: chain.evolves_to.map(evolutionFamily) };
}

/** Looks a Pokémon up by species name; multi-form species (Deoxys, Urshifu) use their default form */
export async function getPokemonDetails(name: string): Promise<IPokemonDetails> {
	const species = await api.pokemon.getPokemonSpeciesByName(toPokeApiSlug(name));
	const variety = species.varieties.find((v) => v.is_default) ?? species.varieties[0];
	const evolutionChainId = Number(species.evolution_chain?.url.split('/').at(-2));

	const [pokemon, evolutionChain] = await Promise.all([
		api.pokemon.getPokemonByName(variety.pokemon.name),
		evolutionChainId ? api.evolution.getEvolutionChainById(evolutionChainId) : undefined
	]);

	const types = pokemon.types.map(({ type }) => type.name);

	return {
		avatar_url: pokemon.sprites.front_default,
		evolutionFamily: evolutionChain ? evolutionFamily(evolutionChain.chain) : null,
		name: species.name,
		pokemon_id: pokemon.id.toString(),
		type: types.map(capitalizeFirstLetter),
		weakness: getWeaknesses(types).map(capitalizeFirstLetter)
	};
}
