import type { RequestEvent } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import { handleError as handleClientError } from './hooks.client.ts';

const profile = vi.fn();

vi.mock('@supabase/ssr', () => ({
	createServerClient: () => ({
		auth: { getClaims: async () => ({ data: { claims: { sub: 'auth-1' } }, error: null }) },
		from: () => ({ select: () => ({ eq: () => ({ maybeSingle: profile }) }) })
	})
}));

const { handle, handleError } = await import('./hooks.server.ts');

describe('error hooks', () => {
	const url = new URL('https://example.org/join/private-code?invite=private-invite');
	const event = {
		route: { id: '/(app)/join/[code]' },
		url,
		params: { code: 'private-code' },
		request: new Request(url, { method: 'POST', body: 'private-body' })
	} as RequestEvent;

	it('matches a safe server response to a redacted log without exposing the thrown error', async () => {
		using log = vi.spyOn(console, 'error').mockImplementation(() => {});
		const result = await handleError({ event, kind: 'unknown', error: new Error('private-email') });
		expect(result).toEqual({
			message: 'Could not complete your request.',
			referenceId: expect.any(String)
		});
		expect(log).toHaveBeenCalledTimes(1);
		expect(JSON.parse(log.mock.calls[0][0])).toEqual({
			event: 'request_error',
			referenceId: result?.referenceId,
			kind: 'unknown',
			status: 500,
			method: 'POST',
			route: '/(app)/join/[code]'
		});
	});

	it('preserves app messages and only assigns references to server failures', async () => {
		using log = vi.spyOn(console, 'error').mockImplementation(() => {});
		const error = { status: 404, message: 'Series not found.' };
		expect(await handleError({ event, kind: 'app', error })).toBeUndefined();
		expect(log).not.toHaveBeenCalled();
		const result = await handleError({
			event,
			kind: 'app',
			error: { status: 500, message: 'Could not load the lobby.' }
		});
		expect(result).toEqual({ referenceId: expect.any(String) });
	});

	it('keeps client failures local and does not print raw navigation errors', async () => {
		using log = vi.spyOn(console, 'error').mockImplementation(() => {});
		const result = await handleClientError({ event, kind: 'unknown', error: 'private-code' });
		expect(result).toEqual({ message: 'Could not open this page.' });
		expect(log.mock.calls).toEqual([
			[JSON.stringify({ event: 'navigation_error', route: '/(app)/join/[code]' })]
		]);
	});
});

async function getLocals(response = new Response()) {
	const url = new URL('https://example.org/missing');
	const event = {
		url,
		request: new Request(url),
		route: { id: null },
		locals: {}
	} as Parameters<typeof handle>[0]['event'];
	await handle({
		event,
		resolve: async () => response
	});
	return event.locals;
}

describe('hooks locals', () => {
	it('prevents caching signed-in error pages even without a matched route', async () => {
		const response = new Response(null, { status: 404 });
		await getLocals(response);
		expect(response.headers.get('cache-control')).toBe('private, no-store');
	});

	it('shares the trainer and portrait read across layout and page loads only within one request', async () => {
		profile.mockClear();
		profile.mockResolvedValueOnce({
			data: { id: 'trainer', display_name: 'Ada', trainer_portraits: null }
		});
		const first = await getLocals();
		const [header, page] = await Promise.all([first.getTrainer(), first.getTrainer()]);
		expect(header).toEqual(page);
		expect(header?.display_name).toBe('Ada');
		expect(profile).toHaveBeenCalledTimes(1);
		profile.mockResolvedValueOnce({ data: null });
		expect(await (await getLocals()).getTrainer()).toBeNull();
	});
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
