import { describe, expect, it } from 'vitest';
import { actions } from './+page.server.ts';

type DraftEvent = Parameters<NonNullable<typeof actions.draftPokemon>>[0];

function draftWithInsertError(error: { code: string; message: string }) {
	const body = new FormData();
	body.set(
		'pokemon_data',
		JSON.stringify({ name: 'pikachu', pokemon_id: '25', type: ['Electric'] })
	);

	const event = {
		request: new Request('http://localhost/?/draftPokemon', { method: 'POST', body }),
		locals: {
			getTrainer: async () => ({ id: 'trainer-1' }),
			getDraft: async () => ({ active_gym: 'gym-1' }),
			getTeam: async () => ({ id: 'team-1' }),
			supabase: {
				from: () => ({ insert: () => ({ single: async () => ({ error }) }) })
			}
		}
	} as unknown as DraftEvent;

	return actions.draftPokemon!(event);
}

describe('draftPokemon action', () => {
	it('reports a duplicate pick as already drafted', async () => {
		const result = await draftWithInsertError({
			code: '23505',
			message: 'duplicate key value violates unique constraint'
		});

		expect(result).toMatchObject({
			status: 409,
			data: { success: false, message: 'Pokemon already drafted.' }
		});
	});

	it('passes other database errors through as a server error', async () => {
		const result = await draftWithInsertError({ code: '42501', message: 'permission denied' });

		expect(result).toMatchObject({
			status: 500,
			data: { success: false, message: 'permission denied' }
		});
	});
});
