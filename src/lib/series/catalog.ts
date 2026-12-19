import species from '#lib/species.json';
import { toPokeApiSlug } from '#lib/utils.ts';

// Keys are national species IDs, not form IDs or positions in the search results.
export const catalog = new Map(
	Object.entries(species).map(([id, [name, ...type]]) => [
		Number(id),
		{ id: Number(id), name, type }
	])
);
const bySlug = new Map([...catalog.values()].map((entry) => [toPokeApiSlug(entry.name), entry]));
export const speciesNames = [...catalog.values()].map(({ name }) => name);

export function findSpecies(name: string) {
	return bySlug.get(toPokeApiSlug(name));
}
