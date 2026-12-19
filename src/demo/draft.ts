import { z } from 'zod';
import { TEAM_SIZE } from '#lib/constants.ts';
import type { EvolutionStage, IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
import { getWeaknesses } from '#lib/typeChart.ts';
import { capitalizeFirstLetter, flattenEvolutionChain } from '#lib/utils.ts';

export const trainers = ['Ada', 'Ben', 'Cam'] as const;
export const player = trainers[0];
export const totalPicks = trainers.length * TEAM_SIZE;

// A self-contained sample catalog. The shared preview falls back to initials without sprites.
const species: Record<string, string> = {
	Pikachu: 'Electric',
	Bulbasaur: 'Grass Poison',
	Charmander: 'Fire',
	Squirtle: 'Water',
	Eevee: 'Normal',
	Gengar: 'Ghost Poison',
	Snorlax: 'Normal',
	Psyduck: 'Water',
	Dragonite: 'Dragon Flying',
	Jigglypuff: 'Normal Fairy',
	Arcanine: 'Fire',
	Lapras: 'Water Ice',
	Dragonair: 'Dragon',
	Gastly: 'Ghost Poison',
	Haunter: 'Ghost Poison',
	Raichu: 'Electric',
	Pichu: 'Electric',
	Vaporeon: 'Water',
	Jolteon: 'Electric',
	Flareon: 'Fire',
	Abra: 'Psychic',
	Ivysaur: 'Grass Poison',
	Venusaur: 'Grass Poison',
	Charmeleon: 'Fire',
	Charizard: 'Fire Flying',
	Wartortle: 'Water',
	Blastoise: 'Water',
	Butterfree: 'Bug Flying',
	Sandshrew: 'Ground',
	Machop: 'Fighting',
	Geodude: 'Rock Ground',
	Magnemite: 'Electric Steel',
	Dratini: 'Dragon'
};

function stage(name: string, ...next: EvolutionStage[]): EvolutionStage {
	return { name, next };
}

const families = new Map<string, EvolutionStage>();
for (const family of [
	stage('Pichu', stage('Pikachu', stage('Raichu'))),
	stage('Bulbasaur', stage('Ivysaur', stage('Venusaur'))),
	stage('Charmander', stage('Charmeleon', stage('Charizard'))),
	stage('Squirtle', stage('Wartortle', stage('Blastoise'))),
	stage('Dratini', stage('Dragonair', stage('Dragonite'))),
	stage('Gastly', stage('Haunter', stage('Gengar'))),
	stage('Eevee', stage('Vaporeon'), stage('Jolteon'), stage('Flareon'))
]) {
	for (const name of flattenEvolutionChain(family)) families.set(name, family);
}

export const names = Object.keys(species);

export function preview(name: string): IPokemonDetails | undefined {
	const match = Object.entries(species).find(
		([key]) => key.toLowerCase() === name.trim().toLowerCase()
	);
	if (!match) return;
	const [label, types] = match;
	const type = types.split(' ');
	return {
		name: label,
		pokemon_id: label.toLowerCase(),
		type,
		weakness: getWeaknesses(types.toLowerCase().split(' ')).map(capitalizeFirstLetter),
		evolutionFamily: families.get(label) ?? null,
		avatar_url: null
	};
}

export const phases = {
	idle: 'No active draft',
	pick: 'Your pick',
	wait: 'Waiting for a trainer',
	reverse: 'Snake reversal',
	full: 'Your team is full',
	last: 'Last pick',
	results: 'Results'
};

export function isPhase(value: unknown): value is keyof typeof phases {
	return typeof value === 'string' && Object.hasOwn(phases, value);
}

export const draftSchema = z
	.object({
		order: z
			.array(z.enum(trainers))
			.length(trainers.length)
			.refine((ids) => new Set(ids).size === ids.length),
		picks: z
			.array(z.string().refine((name) => names.includes(name)))
			.max(totalPicks)
			.refine((ids) => new Set(ids).size === ids.length)
	})
	.nullable();

export type DemoDraft = z.infer<typeof draftSchema>;

export function preset(phase: keyof typeof phases): DemoDraft {
	if (phase === 'idle') return null;
	const count = {
		pick: 0,
		wait: 1,
		reverse: trainers.length - 1,
		full: totalPicks - trainers.length + 1,
		last: totalPicks - 1,
		results: totalPicks
	}[phase];
	// Ada needs the last seat to pick twice at the reversal or finish first in round six.
	const order = phase === 'full' || phase === 'reverse' ? [...trainers].reverse() : [...trainers];
	return {
		order,
		picks: names.slice(names.length - totalPicks, names.length - totalPicks + count)
	};
}

export function startDraft() {
	const order = [...trainers];
	for (let i = order.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[order[i], order[j]] = [order[j], order[i]];
	}
	return { order, picks: [] };
}

export function board(draft: NonNullable<DemoDraft>) {
	const { order, picks } = draft;
	const turns = Array.from({ length: TEAM_SIZE }, (_, i) =>
		i % 2 ? [...order].reverse() : order
	).flat();
	const current = turns.at(picks.length) ?? null;
	const round = Math.min(TEAM_SIZE, Math.floor(picks.length / order.length) + 1);
	const drafted = new Map(
		picks.map((name, i) => [
			name,
			{
				trainer: turns[i],
				mine: turns[i] === player,
				round: Math.floor(i / order.length) + 1,
				pick: i + 1
			}
		])
	);
	const team = (id: string) =>
		picks
			.filter((_, i) => turns[i] === id)
			.map((name) => ({
				name,
				avatar_url: null,
				type: species[name].split(' ')
			}));
	return {
		current,
		next: turns.at(picks.length + 1) ?? null,
		round,
		roundOrder: turns.slice((round - 1) * order.length, round * order.length),
		lastTrainer: picks.length ? turns[picks.length - 1] : undefined,
		lastPick: picks.at(-1),
		drafted,
		available: names.filter((name) => !drafted.has(name)),
		mine: team(player),
		others: order
			.filter((id) => id !== player)
			.map((id) => ({
				trainerData: { id, display_name: id },
				teamPokemonData: team(id)
			}))
	};
}

export class PickError extends Error {}

export function pick(draft: DemoDraft, name?: string): NonNullable<DemoDraft> {
	if (!draft) throw new PickError('Start a draft before picking.');
	const { current, available } = board(draft);
	if (!current) throw new PickError('This draft is complete.');
	if ((current === player) !== (name !== undefined)) {
		throw new PickError(`It’s ${current}’s turn.`);
	}
	const choice = name ?? available[Math.floor(Math.random() * available.length)];
	if (!available.includes(choice)) throw new PickError('Choose an available Pokémon.');
	return { ...draft, picks: [...draft.picks, choice] };
}
