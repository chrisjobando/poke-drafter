import type { SubmitFunction } from '$app/forms';
import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';

export type PreviewSubmit = SubmitFunction<
	{ selectedPokemon: IPokemonDetails; detailStatus?: 'basic'; message: string },
	{ message: string }
>;

export interface DraftPick {
	trainer: string;
	mine: boolean;
	round: number;
	pick: number;
	gym?: string;
}

export interface IPokemonSelection {
	pokemonName: string;
	selectedPokemon: IPokemonDetails | undefined;
}

export function createPokemonSelection(
	preview: () => IPokemonDetails | undefined
): IPokemonSelection {
	let pokemonName = $derived(preview()?.name ?? '');
	let selectedPokemon = $derived(preview());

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
