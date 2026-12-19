import { describe, expect, it, vi } from 'vitest';

const profile = vi.fn();

vi.mock('@supabase/ssr', () => ({
	createServerClient: () => ({
		auth: { getClaims: async () => ({ data: { claims: { sub: 'auth-1' } }, error: null }) },
		from: () => ({ select: () => ({ eq: () => ({ maybeSingle: profile }) }) })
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
	it('allows profile creation when the signed-in trainer has no profile', async () => {
		profile.mockResolvedValueOnce({ data: null, error: null });
		const locals = await getLocals();
		await expect(locals.getTrainer()).resolves.toBeNull();
	});

	it('does not mistake a failed profile query for a missing trainer', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		profile.mockResolvedValueOnce({ data: null, error: { code: '08006' } });
		const locals = await getLocals();
		try {
			await expect(locals.getTrainer()).rejects.toMatchObject({
				status: 500,
				body: { message: 'Could not load your trainer profile.' }
			});
		} finally {
			log.mockRestore();
		}
	});
});
