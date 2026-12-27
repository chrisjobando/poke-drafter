import { describe, expect, it } from 'vitest';
import { catalog, findSpecies } from '#lib/series/catalog.ts';
import { reconnectRecap } from '#lib/series/recap.ts';
import { findOpponent, pixelmonGyms } from '#lib/series/scouting.ts';
import { getBoard, projectBoard } from './board.ts';
import { seriesLocals } from './fixture.ts';

const ada = '00000000-0000-4000-8000-000000000001';
const ben = '00000000-0000-4000-8000-000000000002';
const gym = {
	name: 'Circuit',
	revision: 19,
	label: 'Harbor',
	position: 2,
	complete: false,
	paused: false,
	host: ada,
	members: [
		{ id: ada, name: 'Ada', outcome: 'pending' },
		{ id: ben, name: 'Ben', outcome: 'pending' }
	],
	turns: [
		{ number: 1, round: 1, trainer: ada, species: 25 },
		{ number: 2, round: 1, trainer: ben, species: 26 },
		{ number: 3, round: 2, trainer: ben, species: null },
		{ number: 4, round: 2, trainer: ada, species: null }
	],
	previous: [{ number: 1, round: 1, trainer: ben, species: 122, gym: 'Pewter', position: 1 }]
};

describe('series gym board', () => {
	it('counts actual slots across a snake reversal and stops after the final turn', () => {
		const turns = gym.turns.map((slot, i) => (i === 1 ? { ...slot, species: null } : slot));
		const reversal = { ...gym, turns };
		expect(projectBoard(reversal, ada).nextPickIn).toBe(2);
		expect(projectBoard(reversal, ben).nextPickIn).toBe(1);
		expect(projectBoard({ ...reversal, paused: true }, ada).nextPickIn).toBeNull();
		expect(projectBoard(gym, ada).nextPickIn).toBe(1);
		expect(projectBoard(gym, ben).nextPickIn).toBeNull();
	});

	it('recaps only new picks in turn order, never prior gyms or ambiguous changes', async () => {
		const load = (filled: number, revision: number, gymId = ben) =>
			getBoard(
				seriesLocals(ben, async () =>
					Response.json({
						...gym,
						revision,
						turns: gym.turns.map((turn, i) => ({ ...turn, species: i < filled ? i + 1 : null }))
					})
				),
				ada,
				gymId
			);
		const before = await load(0, 1);
		const after = await load(3, 4);
		expect(after.drafted).toBeUndefined();
		expect(reconnectRecap(before, after)?.picks).toEqual([
			{ number: 1, trainer: 'Ada', name: 'Bulbasaur' },
			{ number: 2, trainer: 'Ben', name: 'Ivysaur' },
			{ number: 3, trainer: 'Ben', name: 'Venusaur' }
		]);
		expect(reconnectRecap(await load(2, 3), after)?.picks).toHaveLength(1);
		expect(reconnectRecap(after, after)).toBeUndefined();
		expect(reconnectRecap(after, await load(2, 5))?.picks).toEqual([]);
		expect(reconnectRecap(before, await load(3, 7))?.picks).toEqual([]);
		expect(reconnectRecap(before, await load(3, 4, ada))).toBeUndefined();
	});

	it('sends availability only on an active turn while keeping the waiting board intact', async () => {
		const load = (id: string, paused = false) =>
			getBoard(
				seriesLocals(id, async () => Response.json({ ...gym, paused })),
				ada,
				ben
			);
		const { drafted, ...waiting } = await load(ada);
		expect(drafted).toBeUndefined();
		expect(waiting.current?.name).toBe('Ben');
		expect(waiting.mine.teamPokemonData[0].name).toBe('Pikachu');
		expect((await load(ben, true)).drafted).toBeUndefined();
		const active = await load(ben);
		expect(active.drafted?.get('Mr. Mime')?.gym).toBe('Gym 1: Pewter');
		expect(active.drafted?.get('Raichu')?.mine).toBe(true);
	});

	it('keeps one matching outfit per trainer when switching perspectives', () => {
		const portrait = { style: 'Neutral', cut: 'Long', skin: 'Bronze', hair: 'Ink', outfit: 'Pine' };
		const input = {
			...gym,
			members: [
				{ ...gym.members[0], portrait },
				{ ...gym.members[1], portrait: null }
			]
		};
		expect(projectBoard(input, ada).mine.trainerData.portrait).toEqual(portrait);
		const peer = projectBoard(input, ben);
		expect(peer.others[0].trainerData.portrait).toEqual(portrait);
		expect(peer.mine.trainerData.portrait).toBeNull();
	});
	it('holds the current turn for its owner while only the host has controls', () => {
		const paused = { ...gym, paused: true };
		expect(projectBoard(paused, ben)).toMatchObject({
			current: { name: 'Ben', number: 3 },
			myTurn: false,
			isHost: false
		});
		expect(projectBoard(paused, ada)).toMatchObject({ myTurn: false, isHost: true });
		expect(projectBoard(gym, ben).myTurn).toBe(true);
	});
	it('shows the saved leader roster without adding anyone to the draft or taking species', () => {
		const board = projectBoard(
			{
				...gym,
				scouting: {
					types: ['Electric', 'Water'],
					leader: 'Tesla',
					levelCap: null,
					team: [10009, 10100, 462]
				}
			},
			ada
		);
		expect(board.scouting?.types).toEqual(['Electric', 'Water']);
		expect(board.scouting?.team.map(({ type }) => type)).toEqual([
			['Electric', 'Water'],
			['Electric', 'Psychic'],
			['Electric', 'Steel']
		]);
		expect(board.drafted.has('Magnezone')).toBe(false);
		expect(board.others).toHaveLength(1);
		expect(findSpecies('Alolan Raichu')).toBeUndefined();
	});

	it('resolves each preset member to a known opponent of the advertised type', () => {
		for (const [type, gym] of pixelmonGyms) {
			for (const name of gym.team) expect(findOpponent(name)?.type).toContain(type);
		}
	});
	it('uses the saved reversal order and keeps previous gym picks off the current teams', () => {
		const board = projectBoard(gym, ben);
		expect(board.myTurn).toBe(true);
		expect(board.current).toMatchObject({ number: 3, name: 'Ben', round: 2 });
		expect(board.order.map((member) => member.display_name)).toEqual(['Ben', 'Ada']);
		expect(board.next).toBe('Ada');
		expect(board.last).toMatchObject({
			mine: true,
			name: 'Raichu',
			avatar_url: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/26.png'
		});
		expect(board.mine.teamPokemonData.map((p) => p.name)).toEqual(['Raichu']);
		expect(board.drafted.get('Mr. Mime')).toMatchObject({ mine: true, gym: 'Gym 1: Pewter' });
		expect(board.drafted.get('Pikachu')?.mine).toBe(false);
		expect(board.drafted.has('Pichu')).toBe(false);
		expect(projectBoard(gym, ada).myTurn).toBe(false);
	});

	it('renders completed teams from saved IDs without a current turn or network lookups', () => {
		const result = projectBoard(
			{
				...gym,
				complete: true,
				turns: gym.turns.slice(0, 2),
				previous: []
			},
			ada
		);
		expect(result.current).toBeNull();
		expect(result.next).toBeNull();
		expect(result.nextPickIn).toBeNull();
		expect(result.myTurn).toBe(false);
		expect(result.mine.teamPokemonData[0]).toMatchObject({
			name: 'Pikachu',
			type: ['Electric'],
			avatar_url: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png'
		});
	});

	it('resolves the supported ID range and species aliases without accepting form IDs', () => {
		for (let id = 1; id <= 1025; id++) {
			const entry = catalog.get(id);
			expect(entry && findSpecies(entry.name)?.id).toBe(id);
		}
		expect(findSpecies('mr-mime')?.id).toBe(122);
		expect(findSpecies('Farfetch’d')?.id).toBe(83);
		expect(findSpecies('pecharunt')?.id).toBe(1025);
		expect(findSpecies('deoxys-attack')).toBeUndefined();
	});
});
