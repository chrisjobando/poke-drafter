import { describe, expect, it } from 'vitest';
import { load } from './+page.server.ts';

function homeEvent(query = '', signedIn = false) {
	return {
		url: new URL(`https://pokedrafter.example/${query}`),
		locals: {
			getClaims: async () =>
				signedIn ? { sub: 'trainer', iss: 'supabase', aud: 'authenticated', exp: 1, iat: 0 } : null
		}
	} as Parameters<typeof load>[0];
}

describe('homepage', () => {
	it('renders for signed-out visitors, including an invalid invitation', async () => {
		expect(await load(homeEvent())).toEqual({});
		expect(await load(homeEvent('?invite=invalid'))).toEqual({});
	});

	it('keeps signed-in visitors on My series', async () => {
		await expect(load(homeEvent('', true))).rejects.toMatchObject({
			status: 303,
			location: '/series'
		});
	});

	it.each([false, true])('prioritizes an invitation when signedIn=%s', async (signedIn) => {
		const invite = 'a'.repeat(64);
		await expect(load(homeEvent(`?invite=${invite}`, signedIn))).rejects.toMatchObject({
			status: 303,
			location: `/join/${invite}`
		});
	});
});
