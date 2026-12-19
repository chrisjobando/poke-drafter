import { describe, expect, it } from 'vitest';
import {
	board,
	draftSchema,
	pick,
	PickError,
	player,
	preset,
	preview,
	startDraft
} from './draft.ts';

describe('practice gym', () => {
	it('keeps the same trainer for separate picks across a snake reversal', () => {
		const draft = preset('reverse')!;
		expect(board(draft)).toMatchObject({ round: 1, current: player, next: player });
		const second = pick(draft, 'Pikachu');
		expect(board(second)).toMatchObject({ round: 2, current: player });
		expect(board(second).mine).toMatchObject([{ name: 'Pikachu', type: ['Electric'] }]);
		expect(() => pick(second, 'Pikachu')).toThrow(PickError);
		expect(() => pick(second)).toThrow(PickError);
		const next = board(pick(second, 'Bulbasaur'));
		expect(next.current).toBe('Ben');
		expect(next.mine[1].type).toEqual(['Grass', 'Poison']);
		expect(next.drafted.get('Pikachu')).toEqual({ trainer: player, mine: true, round: 1, pick: 3 });
		expect(next.drafted.get('Bulbasaur')).toEqual({
			trainer: player,
			mine: true,
			round: 2,
			pick: 4
		});
		expect(next.drafted.get('Raichu')).toEqual({ trainer: 'Cam', mine: false, round: 1, pick: 1 });
		expect(next.drafted.has('Ivysaur')).toBe(false);
	});

	it('steps only opponents and stops at the player, without consuming rejected turns', () => {
		const draft = preset('wait')!;
		expect(() => pick(draft, 'Pikachu')).toThrow(PickError);
		const next = pick(draft);
		expect(next.picks).toHaveLength(2);
		const after = pick(pick(pick(next)));
		expect(board(after).current).toBe(player);
		expect(() => pick(after)).toThrow(PickError);
		expect(draft.picks).toHaveLength(1);
	});

	it('distinguishes a full player team from the last turn and completed results', () => {
		const full = board(preset('full')!);
		expect(full.mine).toHaveLength(6);
		expect(full.current).toBe('Ben');
		const last = preset('last')!;
		expect(board(last)).toMatchObject({ round: 6, current: player, next: null });
		const finished = pick(last, 'Pikachu');
		expect(board(finished).current).toBeNull();
		expect(() => pick(finished)).toThrow(PickError);
		expect(() => pick(preset('idle'))).toThrow(PickError);
	});

	it('plays a shuffled gym to completion with six unique picks per trainer', () => {
		let draft = draftSchema.parse(startDraft())!;
		for (let i = 0; i < 18; i++) {
			const { current, available } = board(draft);
			draft = pick(draft, current === player ? available[0] : undefined);
		}
		const result = board(draft);
		expect(result.mine).toHaveLength(6);
		expect(result.others.map((trainer) => trainer.teamPokemonData.length)).toEqual([6, 6]);
		expect(new Set(draft.picks).size).toBe(18);
		expect(result.current).toBeNull();
	});

	it('previews only local species and computes dual-type weaknesses without sprites', () => {
		expect(preview('  charizard ')).toMatchObject({
			type: ['Fire', 'Flying'],
			weakness: ['Water', 'Electric', 'Rock'],
			avatar_url: null
		});
		expect(preview('not in the demo')).toBeUndefined();
	});

	it('can preview intermediate stages and switch between sibling evolutions locally', () => {
		expect(preview('Dragonair')?.evolutionFamily?.name).toBe('Dratini');
		expect(preview('Haunter')?.evolutionFamily?.name).toBe('Gastly');
		const family = preview('Jolteon')?.evolutionFamily;
		expect(family?.name).toBe('Eevee');
		expect(family?.next.map(({ name }) => preview(name)?.name)).toEqual([
			'Vaporeon',
			'Jolteon',
			'Flareon'
		]);
	});
});
