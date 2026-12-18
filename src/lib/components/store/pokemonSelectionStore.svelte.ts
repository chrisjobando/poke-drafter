import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';

export interface IPokemonSelection {
	pokemonName: string;
	selectedPokemon: IPokemonDetails | undefined;
}

export function createPokemonSelection(): IPokemonSelection {
	let pokemonName = $state<string>('');
	let selectedPokemon = $state<IPokemonDetails | undefined>();

	return {
		get pokemonName() {
			return pokemonName;
		},
		get selectedPokemon() {
			return selectedPokemon;
		},
		set pokemonName(searchQuery: string) {
			pokemonName = searchQuery;
		},
		set selectedPokemon(pokemonData: IPokemonDetails | undefined) {
			selectedPokemon = pokemonData;
		}
	};
}
