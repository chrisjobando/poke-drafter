import { expect, it } from 'vitest';
import type { LobbySnapshot } from '#lib/db/schema/SeriesSchema.ts';
import { seriesProgress } from './progress.ts';

const members = ['Ada', 'Ben', 'Cam'].map((name) => ({
	trainer_id: name,
	display_name: name,
	portrait: null
}));

type Gym = LobbySnapshot['gyms'][number];

function gym(position: number, results: Gym['results']): Gym {
	return {
		id: String(position),
		position,
		label: 'Coast',
		gym_types: ['Water'],
		completed_at: '2026-12-19',
		paused: false,
		turns: [],
		results
	};
}

it('shares ranks by badges regardless of losses and excludes missing or cleared results from losses', () => {
	const first = gym(1, { Ada: 'loss', Ben: 'win', Cam: 'win' });
	const second = gym(2, { Ada: 'pending', Ben: 'loss' });
	const standings = () =>
		seriesProgress({ members, gyms: [second, first], host_id: 'Ada', status: 'complete' }, 'Ben')
			.members;
	expect(standings()).toMatchObject([
		{ name: 'Ben', rank: 1, badges: 1, losses: 1, pending: 0, you: true },
		{ name: 'Cam', rank: 1, badges: 1, losses: 0, pending: 1 },
		{ name: 'Ada', rank: 3, badges: 0, losses: 1, pending: 1, host: true }
	]);
	second.results.Ada = 'win';
	expect(standings().map((m) => m.rank)).toEqual([1, 1, 1]);
});

it('restores the correct trainer, team and availability after undoing a snake pick', () => {
	const visit: Gym = {
		...gym(2, {}),
		completed_at: null,
		paused: true,
		turns: [
			[1, 1, 0, 25],
			[2, 1, 1, 26],
			[3, 2, 1, null]
		]
	};
	const progress = seriesProgress(
		{ members, gyms: [visit], host_id: 'Ada', status: 'active' },
		'Ben'
	);
	expect(progress.gyms[0].current).toEqual({ trainer: 'Ben', mine: true, round: 2, number: 3 });
	expect(progress.gyms[0].teams.get('Ben')).toEqual(['Raichu']);
	expect(progress.members[1]).toMatchObject({ picks: 1, pending: 0 });
	expect(progress.remaining).toBe(1023);
	expect(progress.drafted).toBeUndefined();
});

it('keeps prior-pick details only while preparing a gym and respects original seats after ranking', () => {
	const visit = gym(1, { Cam: 'win' });
	visit.turns = [
		[1, 1, 1, 25],
		[2, 1, 0, 26]
	];
	const series = { members, gyms: [visit], host_id: 'Ada' };
	const preparing = seriesProgress({ ...series, status: 'active' }, 'Ben');
	expect(preparing.members[0].name).toBe('Cam');
	expect(preparing.drafted?.get('Pikachu')).toEqual({
		trainer: 'Ben',
		mine: true,
		round: 1,
		pick: 1,
		gym: 'Gym 1: Coast'
	});
	const complete = seriesProgress({ ...series, status: 'complete' }, 'Ben');
	expect(complete.drafted).toBeUndefined();
	expect(complete.remaining).toBe(preparing.remaining);
	expect(complete.gyms).toEqual(preparing.gyms);
});
