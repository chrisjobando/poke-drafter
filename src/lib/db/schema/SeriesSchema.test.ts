import { describe, expect, it } from 'vitest';
import {
	afterAuth,
	InviteInput,
	LobbyPreview,
	PreviewGym,
	SeriesPick,
	SeriesSchema,
	StartGym
} from './SeriesSchema.ts';

describe('series setup', () => {
	it('extracts a local invitation destination without trusting a pasted origin', () => {
		const code = 'c'.repeat(64);
		expect(InviteInput.parse(` https://example.org/join/${code}?from=chat `)).toBe(code);
		expect(InviteInput.parse(`http://localhost:5173/join/${code}/`)).toBe(code);
		expect(InviteInput.parse(code)).toBe(code);
		for (const value of [
			'not a link',
			`https://example.org/series/${code}`,
			`https://example.org/join/${code}/more`,
			`file:///join/${code}`,
			code.slice(1)
		]) {
			expect(InviteInput.safeParse(value).success).toBe(false);
		}
	});

	it('lands on My series unless the trainer is continuing an invitation', () => {
		expect(afterAuth(new URL('https://example.org/auth/signin'))).toBe('/series');
		expect(afterAuth(new URL('https://example.org/?invite=invalid'))).toBe('/series');
		const code = 'a'.repeat(64);
		expect(afterAuth(new URL(`https://example.org/?invite=${code}`))).toBe(`/join/${code}`);
	});
	it('shares partial scouting settings without making an unnamed gym playable', () => {
		const fields = { label: '  ', revision: '2', opponents: ['Wash Rotom'] };
		expect(PreviewGym.parse(fields)).toMatchObject({ label: '', opponents: [10009] });
		expect(StartGym.safeParse(fields).success).toBe(false);
		expect(PreviewGym.safeParse({ ...fields, opponents: ['Wash'] }).success).toBe(false);
		const preview = LobbyPreview.parse({
			label: '',
			types: [],
			levelCap: null,
			leader: null,
			team: [10009]
		});
		expect(preview.team[0]).toMatchObject({ name: 'Wash Rotom', type: ['Electric', 'Water'] });
	});
	it('requires a positive revision and an exact turn on pick submissions', () => {
		const form = { revision: '4', turn: '2', pokemon_name: 'Pikachu' };
		expect(SeriesPick.parse(form)).toMatchObject({ revision: 4, turn: 2 });
		expect(SeriesPick.safeParse({ ...form, turn: '1.2' }).success).toBe(false);
		expect(SeriesPick.safeParse({ ...form, revision: '' }).success).toBe(false);
		expect(StartGym.safeParse({ revision: '2', label: '   ' }).success).toBe(false);
	});
	it('trims the series name and rejects blank or overlong names', () => {
		expect(SeriesSchema.parse({ name: '  Summit  ' })).toEqual({ name: 'Summit' });
		expect(SeriesSchema.safeParse({ name: '   ' }).success).toBe(false);
		expect(SeriesSchema.safeParse({ name: 'a'.repeat(65) }).success).toBe(false);
	});

	it('accepts partial scouting teams and rejects unknown types, species and invalid caps', () => {
		const gym = {
			revision: '2',
			label: 'Harbor',
			specialties: ['Water', 'Ice'],
			cap: '50',
			leader: ' Nereus ',
			opponents: ['Swampert', '', 'Wash Rotom']
		};
		expect(StartGym.parse(gym)).toMatchObject({
			specialties: ['Water', 'Ice'],
			leader: 'Nereus',
			cap: 50,
			opponents: [260, 10009]
		});
		expect(StartGym.parse({ label: 'Plain', revision: 1 })).toMatchObject({
			opponents: [],
			specialties: []
		});
		for (const change of [
			{ specialties: ['Rainbow'] },
			{ specialties: ['Water', 'Water'] },
			{ specialties: ['Fire', 'Water', 'Ice'] },
			{ cap: '0' },
			{ cap: '101' },
			{ cap: '2.5' },
			{ opponents: ['Unknown'] },
			{ opponents: Array(7).fill('Eevee') }
		]) {
			expect(StartGym.safeParse({ ...gym, ...change }).success).toBe(false);
		}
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
