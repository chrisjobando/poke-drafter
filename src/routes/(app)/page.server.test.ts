import { beforeEach, describe, expect, it, vi } from 'vitest';
import { actions } from './+page.server.ts';

vi.mock('#lib/server/pokeapi.ts', () => ({
	getPokemonDetails: vi.fn(async (name: string) => ({
		avatar_url: 'https://example.com/pikachu.png',
		evolutionFamily: {
			name: 'pichu',
			next: [{ name: 'pikachu', next: [{ name: 'raichu', next: [] }] }]
		},
		name,
		pokemon_id: '25',
		type: ['Electric'],
		weakness: ['Ground']
	}))
}));

type DraftEvent = Parameters<NonNullable<typeof actions.draftPokemon>>[0];

const insert = vi.fn();

function draft({
	activeTrainer = 'trainer-1',
	roundNumber = 1,
	teamSize = 0,
	insertError = null as { code: string; message: string } | null
} = {}) {
	const body = new FormData();
	body.set('pokemon_name', 'pikachu');
	// Anything else the browser sends is ignored
	body.set('pokemon_data', JSON.stringify({ name: 'mew', pokemon_id: '151' }));

	insert.mockResolvedValue({ error: insertError });

	const event = {
		request: new Request('http://localhost/?/draftPokemon', { method: 'POST', body }),
		locals: {
			getTrainer: async () => ({ id: 'trainer-1' }),
			getDraft: async () => ({
				active_gym: 'gym-1',
				active_trainer: activeTrainer,
				round_number: roundNumber
			}),
			getTeam: async () => ({ id: 'team-1' }),
			supabase: {
				from: () => ({
					select: () => ({ eq: async () => ({ count: teamSize, error: null }) }),
					insert
				})
			}
		}
	} as unknown as DraftEvent;

	return actions.draftPokemon!(event);
}

describe('draftPokemon action', () => {
	beforeEach(() => insert.mockReset());

	it('inserts the Pokémon looked up on the server', async () => {
		await draft();

		expect(insert).toHaveBeenCalledWith({
			avatar_url: 'https://example.com/pikachu.png',
			evolution_chain: ['pichu', 'pikachu', 'raichu'],
			name: 'pikachu',
			pokemon_id: '25',
			type: ['Electric'],
			weakness: ['Ground'],
			gym_id: 'gym-1',
			team_id: 'team-1'
		});
	});

	it("rejects a pick when it isn't the trainer's turn", async () => {
		const result = await draft({ activeTrainer: 'trainer-2' });

		expect(result).toMatchObject({ status: 403, data: { message: 'It is not your turn.' } });
		expect(insert).not.toHaveBeenCalled();
	});

	it('rejects a pick when the team is full', async () => {
		const result = await draft({ roundNumber: 7, teamSize: 6 });

		expect(result).toMatchObject({ status: 409, data: { message: 'Your team is full.' } });
		expect(insert).not.toHaveBeenCalled();
	});

	it('allows one pick per round', async () => {
		expect(await draft({ roundNumber: 2, teamSize: 1 })).toBeUndefined();

		const result = await draft({ roundNumber: 2, teamSize: 2 });

		expect(result).toMatchObject({
			status: 409,
			data: { message: 'You have already picked this round.' }
		});
	});

	it('reports a pick the pick-limit trigger rejected as already picked', async () => {
		const result = await draft({
			insertError: { code: '23514', message: 'This team has already picked this round' }
		});

		expect(result).toMatchObject({
			status: 409,
			data: { message: 'You have already picked this round.' }
		});
	});

	it('reports a duplicate pick as already drafted', async () => {
		const result = await draft({
			insertError: { code: '23505', message: 'duplicate key value violates unique constraint' }
		});

		expect(result).toMatchObject({
			status: 409,
			data: { success: false, message: 'Pokemon already drafted.' }
		});
	});

	it('reports an insert the access policy rejected as out of turn', async () => {
		const result = await draft({
			insertError: { code: '42501', message: 'new row violates row-level security policy' }
		});

		expect(result).toMatchObject({ status: 403, data: { message: 'It is not your turn.' } });
	});

	it('passes other database errors through as a server error', async () => {
		const result = await draft({ insertError: { code: '08006', message: 'connection failure' } });

		expect(result).toMatchObject({
			status: 500,
			data: { success: false, message: 'connection failure' }
		});
	});
});
