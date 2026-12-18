import { describe, expect, it } from 'vitest';
import type { ChainLink } from 'pokenode-ts';
import { flattenEvolutionChain, toPokeApiSlug } from './pokeapi.ts';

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

describe('flattenEvolutionChain', () => {
	const link = (name: string, evolves_to: ChainLink[] = []) =>
		({ species: { name, url: '' }, evolves_to }) as unknown as ChainLink;

	it('includes every branch', () => {
		const eevee = link('eevee', [link('vaporeon'), link('jolteon'), link('flareon')]);

		expect(flattenEvolutionChain(eevee)).toEqual(['eevee', 'vaporeon', 'jolteon', 'flareon']);
	});

	it('lists stages in order', () => {
		const chain = link('oddish', [link('gloom', [link('vileplume'), link('bellossom')])]);

		expect(flattenEvolutionChain(chain)).toEqual(['oddish', 'gloom', 'vileplume', 'bellossom']);
	});
});
