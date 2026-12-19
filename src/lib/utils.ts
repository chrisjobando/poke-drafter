import type { EvolutionStage } from '#lib/db/schema/DatabaseTypes.ts';

export function capitalizeFirstLetter(str: string) {
	return str.charAt(0).toUpperCase() + str.slice(1);
}

/** Converts a display name ("Mr. Mime", "Nidoran♀", "Flabébé") to a PokeAPI species slug */
export function toPokeApiSlug(name: string) {
	return name
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/♀/g, '-f')
		.replace(/♂/g, '-m')
		.replace(/['’.:]/g, '')
		.trim()
		.replace(/\s+/g, '-');
}

/** Keep the draft's stored names in stage order, including split evolutions. */
export function flattenEvolutionChain(family: EvolutionStage | null) {
	const stages = family ? [family] : [];
	for (const stage of stages) stages.push(...stage.next);
	return stages.map((stage) => stage.name);
}
