import { describe, expect, it } from 'vitest';
import { afterAuth, SeriesSchema } from './SeriesSchema.ts';

describe('series setup', () => {
	it('trims the series name and rejects blank or overlong names', () => {
		expect(SeriesSchema.parse({ name: '  Summit  ' })).toEqual({ name: 'Summit' });
		expect(SeriesSchema.safeParse({ name: '   ' }).success).toBe(false);
		expect(SeriesSchema.safeParse({ name: 'a'.repeat(65) }).success).toBe(false);
	});

	it('keeps the usual profile destination unless a valid invite is present', () => {
		const url = new URL('http://localhost/auth/signup');
		for (const value of ['', '//example.org', '../other', 'a'.repeat(63)]) {
			url.searchParams.set('invite', value);
			expect(afterAuth(url, '/auth/create-profile')).toBe('/auth/create-profile');
		}
		url.searchParams.set('invite', 'f'.repeat(64));
		expect(afterAuth(url, '/auth/create-profile')).toBe(`/join/${'f'.repeat(64)}`);
	});
});
