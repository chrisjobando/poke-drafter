import { describe, expect, it } from 'vitest';
import { getWeaknesses } from './typeChart.ts';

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
