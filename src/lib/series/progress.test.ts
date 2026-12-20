import { expect, it } from 'vitest';
import { seriesProgress } from './progress.ts';

const roster = ['Ada', 'Ben', 'Cam'].map((name, i) => ({
	trainer_id: name,
	display_name: name,
	joined_at: `2026-12-1${i}`
}));

function gym(position: number, results: string[]) {
	return {
		id: String(position),
		position,
		label: 'Coast',
		gym_types: ['Water'],
		completed_at: '2026-12-19',
		paused: false,
		series_turns: [],
		series_gym_results: results.map((outcome, i) => ({ trainer_id: roster[i].trainer_id, outcome }))
	};
}

it('shares ranks by badges regardless of losses and excludes missing or cleared results from losses', () => {
	const first = gym(1, ['loss', 'win', 'win']);
	const second = gym(2, ['pending', 'loss']);
	const standings = () => seriesProgress(roster, [first, second], 'Ben', 'Ada').members;
	expect(standings()).toMatchObject([
		{ name: 'Ben', rank: 1, badges: 1, losses: 1, pending: 0, you: true },
		{ name: 'Cam', rank: 1, badges: 1, losses: 0, pending: 1 },
		{ name: 'Ada', rank: 3, badges: 0, losses: 1, pending: 1, host: true }
	]);
	second.series_gym_results[0].outcome = 'win';
	expect(standings().map((m) => m.rank)).toEqual([1, 1, 1]);
});

it('restores the correct trainer, team and availability after undoing a snake pick', () => {
	const visit = {
		...gym(2, []),
		completed_at: null,
		paused: true,
		series_turns: [
			{ trainer_id: 'Ben', turn_number: 3, round_number: 2, species_id: null },
			{ trainer_id: 'Ada', turn_number: 1, round_number: 1, species_id: 25 },
			{ trainer_id: 'Ben', turn_number: 2, round_number: 1, species_id: 26 }
		]
	};
	const progress = seriesProgress(roster, [visit], 'Ben', 'Ada');
	expect(progress.gyms[0].current).toEqual({ trainer: 'Ben', mine: true, round: 2, number: 3 });
	expect(progress.gyms[0].teams.get('Ben')).toEqual(['Raichu']);
	expect(progress.members[1]).toMatchObject({ picks: 1, pending: 0 });
	expect(progress.remaining).toBe(1023);
});
