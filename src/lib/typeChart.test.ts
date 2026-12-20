import { describe, expect, it } from 'vitest';
import { analyzeTeam, effectiveness, getWeaknesses } from './typeChart.ts';

describe('team analysis', () => {
	it('distinguishes a shared weakness from a gap and separates resistance from immunity', () => {
		const team = [{ type: ['Water', 'Flying'] }, { type: ['Water'] }];
		const electric = () => analyzeTeam(team).find((row) => row.type === 'Electric');
		expect(electric()).toMatchObject({ weak: 2, resistant: 0, immune: 0, exposed: true });
		team.push({ type: ['Ground', 'Water'] });
		expect(electric()).toMatchObject({ weak: 2, resistant: 0, immune: 1, exposed: false });
		team.push({ type: ['Grass'] });
		expect(electric()).toMatchObject({ weak: 2, resistant: 1, immune: 1, exposed: false });
	});

	it('counts a dual-type attacker only once and ignores neutral defensive matchups', () => {
		const rows = analyzeTeam([{ type: ['Ground', 'Water'] }, { type: ['Fire', 'Flying'] }]);
		expect(rows.find((row) => row.type === 'Fire')).toMatchObject({ coverage: 1 });
		expect(rows.find((row) => row.type === 'Ice')).toMatchObject({
			weak: 0,
			resistant: 0,
			immune: 0
		});
		expect(analyzeTeam([]).every((row) => !row.exposed && !row.coverage)).toBe(true);
	});
});

it('distinguishes a gym specialty from dual-type opponents and their immunities', () => {
	expect(effectiveness('Electric', ['Water'])).toBe(2);
	expect(effectiveness('Electric', ['Water', 'Flying'])).toBe(4);
	expect(effectiveness('Electric', ['Water', 'Ground'])).toBe(0);
	expect(effectiveness('Grass', ['Water', 'Grass'])).toBe(1);
	expect(effectiveness('Water', ['Dragon', 'Grass'])).toBe(0.25);
});

describe('getWeaknesses', () => {
	it('lists the types that hit a single type super effectively', () => {
		expect(getWeaknesses(['electric'])).toEqual(['ground']);
	});

	it('combines dual types, dropping resisted and immune matchups', () => {
		// Fire/Flying: Rock is 4x, Ground can't hit it and Grass is resisted twice
		expect(getWeaknesses(['fire', 'flying'])).toEqual(['water', 'electric', 'rock']);
	});

	it('cancels a weakness that the other type resists', () => {
		// Water/Ground: Electric does nothing, Grass is 4x
		expect(getWeaknesses(['water', 'ground'])).toEqual(['grass']);
	});
});
