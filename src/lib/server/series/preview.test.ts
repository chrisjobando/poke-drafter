import { expect, it, vi } from 'vitest';
import { seriesLocals } from './fixture.ts';
import { previewPokemon } from './preview.ts';

function preview(name: string, access: 'allowed' | 'denied' | 'error' = 'allowed') {
	const locals = seriesLocals('trainer', async () =>
		access === 'error'
			? Response.json({ code: 'failed' }, { status: 400 })
			: Response.json(access === 'allowed' ? [{ id: 'gym' }] : [])
	);
	const request = new Request('https://example.org', {
		method: 'POST',
		body: new URLSearchParams({ pokemon_name: name })
	});
	return previewPokemon(locals, request, 'series', 'gym');
}

it('does not look up or offer a basic selection without gym access', async () => {
	using upstream = vi
		.spyOn(globalThis, 'fetch')
		.mockResolvedValue(new Response(null, { status: 503 }));
	await expect(preview('Pikachu', 'denied')).resolves.toMatchObject({
		status: 404,
		data: { success: false, message: 'Gym not found.' }
	});
	expect(upstream).not.toHaveBeenCalled();
});

it('keeps invalid input and database failures separate from unavailable details', async () => {
	using log = vi.spyOn(console, 'error').mockImplementation(() => {});
	using upstream = vi
		.spyOn(globalThis, 'fetch')
		.mockResolvedValue(new Response(null, { status: 503 }));
	await expect(preview('Unknown')).resolves.toMatchObject({ status: 400 });
	await expect(preview('Pikachu', 'error')).resolves.toMatchObject({
		status: 500
	});
	expect(log).toHaveBeenCalledOnce();
	expect(upstream).not.toHaveBeenCalled();
});

it('offers catalog details if the evolution lookup fails and restores the full preview on retry', async () => {
	const evolution = vi
		.fn()
		.mockResolvedValueOnce(new Response(null, { status: 503 }))
		.mockResolvedValue(
			Response.json({ chain: { species: { name: 'charmander' }, evolves_to: [] } })
		);
	using upstream = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
		const path = String(url);
		if (path.includes('/pokemon-species/')) {
			return Response.json({
				name: 'charizard',
				varieties: [{ is_default: true, pokemon: { name: 'charizard' } }],
				evolution_chain: { url: 'https://example.org/evolution-chain/2/' }
			});
		}
		if (path.includes('/pokemon/')) {
			return Response.json({
				types: [{ type: { name: 'fire' } }, { type: { name: 'flying' } }],
				abilities: [{ ability: { name: 'blaze' }, is_hidden: false }],
				sprites: { front_default: 'portrait' }
			});
		}
		return evolution();
	});
	await expect(preview('charizard')).resolves.toStrictEqual({
		success: true,
		message: 'Basic preview. Live details are unavailable.',
		detailStatus: 'basic',
		selectedPokemon: {
			name: 'Charizard',
			type: ['Fire', 'Flying'],
			weakness: ['Water', 'Electric', 'Rock'],
			avatar_url: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/6.png',
			evolutionFamily: null
		}
	});
	await expect(preview('charizard')).resolves.toStrictEqual({
		success: true,
		message: '',
		selectedPokemon: {
			name: 'Charizard',
			type: ['Fire', 'Flying'],
			weakness: ['Water', 'Electric', 'Rock'],
			avatar_url: 'portrait',
			evolutionFamily: { name: 'Charmander', next: [] },
			abilities: [{ name: 'Blaze', hidden: false }]
		}
	});
	expect(upstream).toHaveBeenCalledWith(
		expect.stringContaining('/evolution-chain/2'),
		expect.anything()
	);
});

it('recognizes native fetch failures without swallowing unrelated TypeErrors', async () => {
	const unexpected = new TypeError('Unexpected lookup bug');
	using upstream = vi
		.spyOn(globalThis, 'fetch')
		.mockRejectedValueOnce(new TypeError('fetch failed', { cause: new Error('ECONNRESET') }))
		.mockRejectedValue(unexpected);
	await expect(preview('Pikachu')).resolves.toMatchObject({ success: true, detailStatus: 'basic' });
	await expect(preview('Pikachu')).rejects.toBe(unexpected);
	expect(upstream).toHaveBeenCalledTimes(2);
});
