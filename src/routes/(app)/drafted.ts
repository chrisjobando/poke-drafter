import type { IPokemon } from '#lib/db/schema/DatabaseTypes.ts';
import type { DraftPick } from '#lib/components/store/pokemonSelectionStore.svelte.ts';
import { toPokeApiSlug } from '#lib/utils.ts';

type PickRow = Pick<IPokemon, 'id' | 'name' | 'created_at'>;

// Standalone picks record their time but not the admin-controlled round they were made in.
export function gymPicks(
	trainer: string,
	mine: PickRow[],
	others: { trainerData: { display_name: string }; teamPokemonData: PickRow[] }[]
) {
	const picks = [
		...mine.map((row) => ({ row, trainer, mine: true })),
		...others.flatMap(({ trainerData, teamPokemonData }) =>
			teamPokemonData.map((row) => ({ row, trainer: trainerData.display_name, mine: false }))
		)
	];
	picks.sort(
		({ row: a }, { row: b }) =>
			Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id)
	);
	return new Map<string, DraftPick>(
		picks.map(({ row, trainer, mine }, i) => [
			toPokeApiSlug(row.name),
			{ trainer, mine, pick: i + 1 }
		])
	);
}
