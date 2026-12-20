import { describe, expect, it, vi } from 'vitest';
import type { ChainLink, EvolutionDetail } from 'pokenode-ts';
import { toPokeApiSlug } from '#lib/utils.ts';
import { evolutionFamily, getPokemonDetails } from './pokeapi.ts';

const resource = (name: string) => ({ name, url: '' });

vi.mock('pokenode-ts', () => ({
	MainClient: class {
		pokemon = {
			getPokemonSpeciesByName: async () => ({
				name: 'eevee',
				varieties: [{ is_default: true, pokemon: resource('eevee') }]
			}),
			getPokemonByName: async () => ({
				abilities: [
					{ ability: resource('run-away'), is_hidden: false },
					{ ability: resource('anticipation'), is_hidden: true }
				],
				sprites: { front_default: null },
				types: [{ type: resource('normal') }]
			})
		};
	}
}));

it('labels abilities and keeps hidden status even without a family', async () => {
	expect(await getPokemonDetails('Eevee')).toMatchObject({
		abilities: [
			{ name: 'Run Away', hidden: false },
			{ name: 'Anticipation', hidden: true }
		],
		evolutionFamily: null
	});
});

describe('toPokeApiSlug', () => {
	it.each([
		['Pikachu', 'pikachu'],
		['Mr. Mime', 'mr-mime'],
		['Mime Jr.', 'mime-jr'],
		["Farfetch'd", 'farfetchd'],
		['Type: Null', 'type-null'],
		['Tapu Koko', 'tapu-koko'],
		['Nidoran♀', 'nidoran-f'],
		['Nidoran♂', 'nidoran-m'],
		['Flabébé', 'flabebe'],
		['Ho-Oh', 'ho-oh'],
		['mr-mime', 'mr-mime']
	])('%s -> %s', (name, slug) => {
		expect(toPokeApiSlug(name)).toBe(slug);
	});
});

describe('evolutionFamily', () => {
	const link = (
		name: string,
		evolves_to: ChainLink[] = [],
		evolution_details?: Partial<EvolutionDetail>[]
	) => ({ species: resource(name), evolves_to, evolution_details }) as ChainLink;

	it('keeps Eevee evolutions as alternatives, not successive stages', () => {
		const eevee = link('eevee', [link('vaporeon'), link('jolteon'), link('flareon')]);

		expect(evolutionFamily(eevee)).toEqual({
			name: 'eevee',
			next: [
				{ name: 'vaporeon', next: [] },
				{ name: 'jolteon', next: [] },
				{ name: 'flareon', next: [] }
			]
		});
	});

	it('keeps branches attached to the stage they evolve from', () => {
		const chain = link('oddish', [link('gloom', [link('vileplume'), link('bellossom')])]);

		expect(evolutionFamily(chain)).toMatchObject({
			name: 'oddish',
			next: [{ name: 'gloom', next: [{ name: 'vileplume' }, { name: 'bellossom' }] }]
		});
	});

	it('groups alternative methods on their own branch without duplicating conditions', () => {
		const stone = { trigger: resource('use-item'), item: resource('leaf-stone') };
		const chain = link('eevee', [
			link(
				'leafeon',
				[],
				[stone, stone, { trigger: resource('level-up'), near_special_rock: true }]
			),
			link(
				'umbreon',
				[],
				[{ trigger: resource('level-up'), min_happiness: 160, time_of_day: 'night' }]
			)
		]);

		expect(evolutionFamily(chain).next).toEqual([
			{
				name: 'leafeon',
				next: [],
				requirements: ['Use Leaf Stone', 'Level up · near a special rock']
			},
			{ name: 'umbreon', next: [], requirements: ['Level up · friendship 160+ · night'] }
		]);
	});

	it.each<[Partial<EvolutionDetail>, string]>([
		[
			{ trigger: resource('level-up'), min_level: 20, relative_physical_stats: 0 },
			'Lv. 20 · Atk = Def'
		],
		[{ trigger: resource('trade'), held_item: resource('metal-coat') }, 'Trade · hold Metal Coat'],
		[
			{ trigger: resource('level-up'), known_move: resource('ancient-power') },
			'Level up · know Ancient Power'
		],
		[
			{ trigger: resource('level-up'), known_move_type: resource('fairy'), min_happiness: 160 },
			'Level up · know a Fairy-type move · friendship 160+'
		],
		[
			{ trigger: resource('level-up'), used_move: resource('rage-fist'), min_move_count: 20 },
			'Level up · use Rage Fist 20 times'
		],
		[{ trigger: resource('unclassified') }, 'Special condition']
	])('formats evolution details %o', (detail, expected) => {
		expect(evolutionFamily(link('stage', [], [detail])).requirements).toEqual([expected]);
	});
});
