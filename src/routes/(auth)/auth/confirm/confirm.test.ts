import { describe, expect, it } from 'vitest';
import { GET } from './+server.ts';

type ConfirmEvent = Parameters<typeof GET>[0];

async function redirectFor(query: string) {
	const event = {
		url: new URL(`http://localhost/auth/confirm${query}`),
		locals: { supabase: { auth: {} } }
	} as unknown as ConfirmEvent;

	try {
		await GET(event);
	} catch (redirect) {
		return (redirect as { location: string }).location;
	}
}

describe('confirm route', () => {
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
