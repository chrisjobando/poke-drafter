import { describe, expect, it, vi } from 'vitest';

type Result = { data: unknown; error: { message: string } | null };

const tables: Record<string, Result> = {};

// A query builder that ignores filters and resolves to the canned result for its table
function query(table: string) {
	const builder = {
		select: () => builder,
		eq: () => builder,
		neq: () => builder,
		order: () => builder,
		maybeSingle: () => builder,
		then: (resolve: (result: Result) => void) => resolve(tables[table])
	};
	return builder;
}

vi.mock('@supabase/ssr', () => ({
	createServerClient: () => ({
		auth: { getClaims: async () => ({ data: { claims: { sub: 'auth-1' } }, error: null }) },
		from: query
	})
}));

const { handle } = await import('./hooks.server.ts');

async function getLocals() {
	const event = { locals: {}, cookies: { getAll: () => [] } };
	return (await handle({
		event,
		resolve: async () => event.locals
	} as never)) as unknown as App.Locals;
}

describe('hooks locals', () => {
	it("groups the active gym's picks under each other trainer", async () => {
		tables.trainers = {
			data: [
				{ id: 'misty', display_name: 'Misty' },
				{ id: 'brock', display_name: 'Brock' }
			],
			error: null
		};
		tables.teams = { data: [{ id: 'team-misty', trainer_id: 'misty' }], error: null };
		tables.pokemon = {
			data: [
				{ name: 'staryu', team_id: 'team-misty' },
				{ name: 'pikachu', team_id: 'team-ash' }
			],
			error: null
		};

		const locals = await getLocals();

		expect(await locals.getOtherTrainers('gym-1', 'ash')).toEqual([
			{
				trainerData: { id: 'misty', display_name: 'Misty' },
				trainerTeamId: 'team-misty',
				teamPokemonData: [{ name: 'staryu', team_id: 'team-misty' }]
			},
			{
				trainerData: { id: 'brock', display_name: 'Brock' },
				trainerTeamId: undefined,
				teamPokemonData: []
			}
		]);
	});

	it('shows a failed query as an error instead of "no draft"', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		tables.drafts = { data: null, error: { message: 'connection failure' } };

		const locals = await getLocals();

		await expect(locals.getDraft()).rejects.toMatchObject({
			status: 500,
			body: { message: 'Could not load the draft.' }
		});
	});
});
