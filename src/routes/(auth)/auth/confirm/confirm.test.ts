import { describe, expect, it } from 'vitest';
import { GET } from './+server.ts';

type ConfirmEvent = Parameters<typeof GET>[0];

async function redirectFor(query: string, confirmationError: Error | null = null) {
	const event = {
		url: new URL(`http://localhost/auth/confirm${query}`),
		locals: {
			supabase: { auth: { exchangeCodeForSession: async () => ({ error: confirmationError }) } }
		}
	} as unknown as ConfirmEvent;

	try {
		await GET(event);
	} catch (redirect) {
		return (redirect as { location: string }).location;
	}
}

describe('confirm route', () => {
	it('finishes password recovery before continuing a valid invitation', async () => {
		const invite = 'b'.repeat(64);
		const query = `?code=confirmation&next=/auth/reset-password&invite=${invite}`;
		expect(await redirectFor(query)).toBe(`/auth/reset-password?invite=${invite}`);
		expect(await redirectFor(query, new Error('Expired'))).toBe(
			`/auth/forgot-password?expired=1&invite=${invite}`
		);
		expect(await redirectFor('?next=/auth/reset-password')).toBe('/auth/forgot-password?expired=1');
		expect(await redirectFor('?code=confirmation&type=recovery&invite=bad')).toBe(
			'/auth/reset-password'
		);
	});
	it('preserves an invite through confirmation or a return to sign-in', async () => {
		const code = 'a'.repeat(64);
		const query = `?code=confirmation&invite=${code}`;
		expect(await redirectFor(query)).toBe(`/join/${code}`);
		expect(await redirectFor(query, new Error('Expired'))).toBe(`/auth/signin?invite=${code}`);
		expect(await redirectFor(`${query}%2Fother`)).toBe('/');
	});

	it('follows a same-site next path', async () => {
		expect(await redirectFor('?next=/auth/create-profile')).toBe('/auth/create-profile');
	});

	it.each(['//evil.com', '/\\evil.com', 'https://evil.com'])(
		'refuses to redirect off-site to %s',
		async (next) => {
			expect(await redirectFor(`?next=${encodeURIComponent(next)}`)).toBe('/');
		}
	);
});
