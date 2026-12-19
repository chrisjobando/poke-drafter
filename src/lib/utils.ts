import type { EvolutionStage } from '#lib/db/schema/DatabaseTypes.ts';

export function capitalizeFirstLetter(str: string) {
	return str.charAt(0).toUpperCase() + str.slice(1);
}

/** Keep the draft's stored names in stage order, including split evolutions. */
export function flattenEvolutionChain(family: EvolutionStage | null) {
	const stages = family ? [family] : [];
	for (const stage of stages) stages.push(...stage.next);
	return stages.map((stage) => stage.name);
}
