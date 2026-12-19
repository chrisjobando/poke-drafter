import { describe, expect, it } from 'vitest';
import { effectiveness, getWeaknesses } from './typeChart.ts';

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
