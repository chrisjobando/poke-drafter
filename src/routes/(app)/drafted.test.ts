import { expect, it } from 'vitest';
import { toPokeApiSlug } from '#lib/utils.ts';
import { gymPicks } from './drafted.ts';

it('matches catalog labels to stored species and orders picks across teams, not by roster', () => {
	const picks = gymPicks(
		'Ada',
		[{ id: 'a', name: 'mr-mime', created_at: '2026-12-19T05:03:00Z' }],
		[
			{
				trainerData: { display_name: 'Ben' },
				teamPokemonData: [
					{ id: 'b', name: 'pichu', created_at: '2026-12-19T05:05:00Z' },
					{ id: 'c', name: 'nidoran-f', created_at: '2026-12-19T05:01:00Z' }
				]
			}
		]
	);
	expect(picks.get(toPokeApiSlug('Nidoran♀'))).toEqual({ trainer: 'Ben', mine: false, pick: 1 });
	expect(picks.get(toPokeApiSlug('Mr. Mime'))).toEqual({ trainer: 'Ada', mine: true, pick: 2 });
	expect(picks.get('pichu')?.pick).toBe(3);
	expect(picks.has('pikachu')).toBe(false);
});
