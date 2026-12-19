import { describe, expect, it } from 'vitest';
import { browseDex, rankDex, reasons, recommendations, searchDex } from './pokedex.ts';
import { opponentById } from './scouting.ts';

const gym = {
	types: ['Water'],
	leader: 'Nereus',
	levelCap: null,
	team: [279, 260, 658, 272, 748, 847].map(opponentById)
};
const pick = { trainer: 'Ada', round: 1, pick: 1, mine: true };
const filters = {
	query: '',
	generation: '',
	availability: '',
	type: '',
	sort: 'recommended'
} as const;

describe('draft assistant', () => {
	it('uses actual dual-type matchups instead of treating every opponent as pure Water', () => {
		const entries = rankDex(undefined, gym, ['Pikachu', 'Charizard', 'Magikarp']);
		expect(entries[0]).toMatchObject({
			name: 'Pikachu',
			advantage: true,
			coverage: 4,
			matchup: 38
		});
		expect(reasons(entries[0], gym)).toContain('Super effective against 4 of 6 opponents');
		const charizard = entries.find((entry) => entry.name === 'Charizard')!;
		expect(reasons(charizard, gym)).toContain('Takes 2× from Water moves');
	});

	it('averages independent specialties without changing real opponent coverage', () => {
		const pool = ['Venusaur', 'Flareon', 'Pikachu'];
		const water = rankDex(undefined, gym, pool);
		const ice = rankDex(undefined, { ...gym, types: ['Ice'] }, pool);
		const mixed = { ...gym, types: ['Water', 'Ice'] };
		const entries = rankDex(undefined, mixed, pool);
		for (const entry of entries) {
			const vsWater = water.find(({ id }) => id === entry.id)!;
			const vsIce = ice.find(({ id }) => id === entry.id)!;
			expect(entry.matchup).toBe((vsWater.matchup + vsIce.matchup) / 2);
			expect(entry.coverage).toBe(vsWater.coverage);
		}
		const flareon = entries.find(({ name }) => name === 'Flareon')!;
		expect(flareon.advantage).toBe(true);
		expect(reasons(flareon, mixed)).toEqual(
			expect.arrayContaining([
				'Takes 2× from Water moves',
				'Hits pure Ice super effectively',
				'Takes 0.5× from Ice moves'
			])
		);
	});

	it('keeps scouting without specialties limited to the actual team', () => {
		const [pikachu] = rankDex(undefined, { ...gym, types: [] }, ['Pikachu']);
		expect(pikachu).toMatchObject({ coverage: 4, matchup: 24, advantage: false });
		const [unscouted] = rankDex(undefined, { ...gym, team: [], types: [] }, ['Pikachu']);
		expect(unscouted.matchup).toBe(0);
		expect(unscouted.score).toBe(unscouted.total / 20);
	});

	it('responds to team weaknesses but does not count old gyms or opponents as teammates', () => {
		const pool = ['Charizard', 'Vaporeon', 'Flareon'];
		const current = rankDex(new Map([['charizard', pick]]), undefined, pool);
		expect(recommendations(current).map((entry) => entry.name)).toEqual(['Vaporeon', 'Flareon']);
		expect(current.find((entry) => entry.name === 'Vaporeon')?.covers).toContain('Water');
		for (const other of [
			{ ...pick, gym: 'Gym 1' },
			{ ...pick, mine: false }
		]) {
			const candidates = recommendations(rankDex(new Map([['Charizard', other]]), undefined, pool));
			expect(candidates).toHaveLength(2);
			expect(candidates.every((entry) => !entry.hasTeam && !entry.covers.length)).toBe(true);
		}
	});

	it('varies type pairings, excludes every taken pick and fills short rosters without duplicates', () => {
		const candidates = recommendations(rankDex(new Map([['Zekrom', pick]]), gym));
		expect(candidates).toHaveLength(6);
		expect(candidates.every((entry) => !entry.pick)).toBe(true);
		expect(new Set(candidates.map(({ type }) => [...type].sort().join())).size).toBe(6);
		const limited = rankDex(undefined, undefined, ['Dratini', 'Dragonair', 'Dragonite']);
		expect(recommendations(limited).map(({ name }) => name)).toEqual([
			'Dragonite',
			'Dragonair',
			'Dratini'
		]);
	});

	it('puts the six diverse recommendations before higher-scoring repeats, then taken picks', () => {
		const entries = rankDex(new Map([['Mewtwo', { ...pick, mine: false }]]), undefined, [
			'Suicune',
			'Snorlax',
			'Blastoise',
			'Vaporeon',
			'Jolteon',
			'Flareon',
			'Golem',
			'Abra',
			'Mewtwo'
		]);
		const shortlist = ['Suicune', 'Snorlax', 'Jolteon', 'Flareon', 'Golem', 'Abra'];
		expect(browseDex(entries, filters).map(({ name }) => name)).toEqual([
			...shortlist,
			'Blastoise',
			'Vaporeon',
			'Mewtwo'
		]);
		const kanto = browseDex(entries, { ...filters, generation: '1' });
		expect(kanto.map(({ name }) => name)).toEqual([
			...shortlist.slice(1),
			'Blastoise',
			'Vaporeon',
			'Mewtwo'
		]);
		const favorites = entries.filter(({ name }) => ['Blastoise', 'Abra'].includes(name));
		const ids = recommendations(entries).map(({ id }) => id);
		expect(browseDex(favorites, filters, ids).map(({ name }) => name)).toEqual([
			'Abra',
			'Blastoise'
		]);
	});

	it('keeps repeat picks that fill a short shortlist in score order', () => {
		const entries = rankDex(undefined, undefined, ['Blastoise', 'Vaporeon', 'Abra']);
		expect(browseDex(entries, filters).map(({ name }) => name)).toEqual([
			'Blastoise',
			'Vaporeon',
			'Abra'
		]);
	});

	it('sorts draft scores regardless of availability and breaks ties by national number', () => {
		const entries = rankDex(new Map([['Vaporeon', { ...pick, mine: false }]]), undefined, [
			'Pikachu',
			'Flareon',
			'Jolteon',
			'Vaporeon'
		]).reverse();
		const sorted = browseDex(entries, { ...filters, sort: 'score' });
		expect(sorted.map(({ name }) => name)).toEqual(['Vaporeon', 'Jolteon', 'Flareon', 'Pikachu']);
	});

	it('matches names and national numbers and combines availability, generation and either type', () => {
		const entries = rankDex(new Map([['mr-mime', pick]]));
		expect(searchDex(entries, '#0025').map(({ name }) => name)).toEqual(['Pikachu']);
		expect(searchDex(entries, '1025')[0].name).toBe('Pecharunt');
		expect(searchDex(entries, 'mr mime')[0].name).toBe('Mr. Mime');
		expect(searchDex(entries, 'flabebe')[0].name).toBe('Flabébé');
		expect(searchDex(entries, 'mew')[0].name).toBe('Mew');
		const matching = browseDex(entries, {
			...filters,
			type: 'Fairy',
			generation: '1',
			availability: 'taken'
		});
		expect(matching.map(({ name }) => name)).toEqual(['Mr. Mime']);
		expect(browseDex(entries, { ...filters, query: '122', availability: 'available' })).toEqual([]);
	});

	it('orders default forms by the chosen stat without mutating the ranked list', () => {
		const entries = rankDex(undefined, undefined, ['Pikachu', 'Snorlax', 'Golem']);
		const original = entries.map(({ id }) => id);
		expect(browseDex(entries, { ...filters, sort: 'speed' })[0]).toMatchObject({
			name: 'Pikachu',
			speed: 90
		});
		expect(browseDex(entries, { ...filters, sort: 'defense' })[0].name).toBe('Golem');
		expect(browseDex(entries, { ...filters, sort: 'attack' })[0].name).toBe('Golem');
		expect(browseDex(entries, { ...filters, sort: 'total' })[0]).toMatchObject({
			name: 'Snorlax',
			total: 540
		});
		expect(entries.map(({ id }) => id)).toEqual(original);
	});
});
