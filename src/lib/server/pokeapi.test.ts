import { describe, expect, it } from 'vitest';
import type { ChainLink } from 'pokenode-ts';
import { toPokeApiSlug } from '#lib/utils.ts';
import { evolutionFamily } from './pokeapi.ts';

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
	const link = (name: string, evolves_to: ChainLink[] = []) =>
		({ species: { name, url: '' }, evolves_to }) as unknown as ChainLink;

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
});
