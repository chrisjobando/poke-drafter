import type { DraftPick } from '#lib/components/store/pokemonSelectionStore.svelte.ts';
import { effectiveness, gymTypes } from '#lib/typeChart.ts';
import { toPokeApiSlug } from '#lib/utils.ts';
import { catalog } from './catalog.ts';
import type { Scouting } from './scouting.ts';
import baseStats from './baseStats.json';

// National ID -> generation and the six default-form base stats in PokéAPI order.
const stats: Record<number, number[]> = baseStats;
const entries = [...catalog.values()].map((species) => {
	const [generation, hp, attack, defense, specialAttack, specialDefense, speed] = stats[species.id];
	return {
		...species,
		slug: toPokeApiSlug(species.name),
		generation,
		hp,
		attack,
		defense,
		specialAttack,
		specialDefense,
		speed,
		total: hp + attack + defense + specialAttack + specialDefense + speed
	};
});

export function rankDex(
	drafted: ReadonlyMap<string, DraftPick> | undefined,
	scouting?: Scouting,
	names?: string[]
) {
	const allowed = names && new Set(names);
	const pool = entries
		.filter((entry) => !allowed || allowed.has(entry.name))
		.map((entry) => ({
			...entry,
			pick: drafted?.get(entry.name) ?? drafted?.get(entry.slug)
		}));
	const team = pool.filter(({ pick }) => pick?.mine && !pick.gym);
	const existing = new Set(team.flatMap((member) => member.type));
	const gaps = gymTypes.filter(
		(attack) =>
			team.some((member) => effectiveness(attack, member.type) > 1) &&
			!team.some((member) => effectiveness(attack, member.type) < 1)
	);
	const types = scouting?.types ?? [];
	const opponents = scouting?.team ?? [];

	return pool
		.map((entry) => {
			const hits = (types: string[]) =>
				entry.type.some((attack) => effectiveness(attack, types) > 1);
			const coverage = opponents.filter((opponent) => hits(opponent.type)).length;
			const specialties = types.map((type) => ({
				type,
				advantage: hits([type]),
				incoming: effectiveness(type, entry.type)
			}));
			const covers = gaps.filter((attack) => effectiveness(attack, entry.type) < 1);
			const adds = entry.type.filter((type) => !existing.has(type));
			// Average independent specialties so the leader’s actual team keeps the same weight.
			const specialtyScore = specialties.reduce(
				(sum, { advantage, incoming }) =>
					sum + (advantage ? 14 : 0) + (incoming < 1 ? 8 : incoming > 1 ? -10 : 0),
				0
			);
			const matchup =
				(opponents.length ? (36 * coverage) / opponents.length : 0) +
				(specialties.length ? specialtyScore / specialties.length : 0);
			const overlap = entry.type.length - adds.length;
			const synergy = 7 * covers.length + (team.length ? 3 * adds.length - 4 * overlap : 0);
			const score = matchup + synergy + entry.total / 20;
			return {
				...entry,
				score,
				matchup,
				coverage,
				specialties,
				advantage: specialties.some((specialty) => specialty.advantage),
				covers,
				adds,
				hasTeam: !!team.length
			};
		})
		.sort((a, b) => b.score - a.score || a.id - b.id);
}

export type DexEntry = ReturnType<typeof rankDex>[number];

/** Offer different type combinations on the six keys, then fill any gaps by rank. */
export function recommendations(entries: DexEntry[]) {
	const seen = new Set<string>();
	const choices: DexEntry[] = [];
	const repeats: DexEntry[] = [];
	for (const entry of entries) {
		if (entry.pick) continue;
		const pairing = [...entry.type].sort().join('/');
		if (seen.has(pairing)) {
			repeats.push(entry);
		} else {
			seen.add(pairing);
			choices.push(entry);
			if (choices.length === 6) return choices;
		}
	}
	return [...choices, ...repeats].slice(0, 6);
}

export function reasons(entry: DexEntry, scouting?: Scouting) {
	const lines: string[] = [];
	if (scouting?.team.length) {
		lines.push(`Super effective against ${entry.coverage} of ${scouting.team.length} opponents`);
	}
	for (const { type, advantage, incoming } of entry.specialties) {
		if (advantage) lines.push(`Hits pure ${type} super effectively`);
		if (incoming !== 1) lines.push(`Takes ${incoming}× from ${type} moves`);
	}
	if (entry.covers.length) lines.push(`Covers team weaknesses: ${entry.covers.join(', ')}`);
	if (entry.hasTeam && entry.adds.length)
		lines.push(`Adds ${entry.adds.join(' and ')} to your team`);
	lines.push(`${entry.total} base stat total · ${entry.speed} Speed`);
	return lines;
}

export function searchDex(entries: DexEntry[], input: string) {
	const query = toPokeApiSlug(input);
	if (!query) return input.trim() ? [] : entries;
	if (/^#?\d+$/.test(query)) {
		const number = Number(query.replace('#', ''));
		return entries.filter((entry) => entry.id === number);
	}
	const priority = (name: string) => (name === query ? 0 : name.startsWith(query) ? 1 : 2);
	return entries
		.filter(({ slug }) => slug.includes(query))
		.sort((a, b) => priority(a.slug) - priority(b.slug) || a.id - b.id);
}

export const sortLabels = {
	recommended: 'Recommended',
	score: 'Draft score',
	id: 'Pokédex number',
	matchup: 'Gym matchup',
	speed: 'Speed',
	attack: 'Attack',
	defense: 'Defense',
	total: 'Base stat total'
};

export function browseDex(
	entries: DexEntry[],
	filters: {
		query: string;
		type: string;
		generation: string;
		availability: string;
		sort: keyof typeof sortLabels;
	},
	recommendedIds: readonly number[] = recommendations(entries).map((entry) => entry.id)
) {
	const { query, type, generation, availability, sort } = filters;
	const group = (entry: DexEntry) => (entry.pick ? 2 : recommendedIds.includes(entry.id) ? 0 : 1);
	return searchDex(entries, query)
		.filter(
			(entry) =>
				(!type || entry.type.includes(type)) &&
				(!generation || entry.generation === Number(generation)) &&
				(!availability || (availability === 'taken') === !!entry.pick)
		)
		.sort((a, b) => {
			if (sort === 'id') return a.id - b.id;
			const primary = sort === 'recommended' ? group(a) - group(b) : b[sort] - a[sort];
			return primary || b.score - a.score || a.id - b.id;
		});
}
