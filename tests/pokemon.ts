import { getRequestEvent } from '$app/server';
import { PokenodeError } from 'pokenode-ts';
import { findSpecies, spriteUrl } from '#lib/series/catalog.ts';

export async function getPokemonDetails(name: string) {
	const species = findSpecies(name);
	if (!species) throw new Error('Unknown test species');
	if (getRequestEvent().request.headers.get('x-test-pokemon') === 'unavailable') {
		throw new PokenodeError(new Response(null, { status: 503 }), undefined);
	}
	return {
		name,
		type: species.type,
		avatar_url: spriteUrl(species.id),
		evolutionFamily: null,
		weakness: []
	};
}
