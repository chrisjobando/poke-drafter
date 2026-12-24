import { beforeAll, expect, test } from 'vitest';
import { createServerClient } from './database.mjs';
import { previewCommand, previewState, seedPreview, trainerFromCookie } from './preview.mjs';

let samples;
const client = (name) =>
	createServerClient('http://127.0.0.1', 'local-fixture', {
		cookies: {
			getAll: () => [{ name: 'test-trainer', value: `${name}@example.invalid` }],
			setAll: () => {
				throw new Error('Tests must not change the browser identity.');
			}
		}
	});

beforeAll(async () => {
	samples = await seedPreview();
}, 20_000);

test('sample series expose setup, actual draft turns and recorded results', async () => {
	const { data } = await client('ada').rpc('series_overview');
	expect(data.map((series) => series.name)).toEqual(
		expect.arrayContaining(samples.map((s) => s.name))
	);
	const results = samples[0];
	const { data: board } = await client('ada').rpc('series_gym_board', {
		target_id: results.series,
		target_gym: results.gym
	});
	expect(board.complete).toBe(true);
	expect(board.turns.filter((turn) => turn.species !== null)).toHaveLength(18);
	expect(board.members.map((member) => member.outcome).sort()).toEqual(['loss', 'win', 'win']);
	const setup = await previewState('ada', { series: samples[2].series });
	expect(setup.gym).toBeNull();
	expect(setup.canSimulate).toBe(false);
});

test('simulation uses the next participant, never skips the viewer and respects a paused draft', async () => {
	const { series, gym } = samples[1];
	const args = { target_id: series, target_gym: gym };
	const { data: before } = await client('ada').rpc('series_gym_board', args);
	const turn = before.turns.find((slot) => slot.species === null);
	const actor = before.members.find((member) => member.id === turn.trainer).name.toLowerCase();
	await expect(previewCommand(actor, { command: 'step', series, gym })).rejects.toMatchObject({
		status: 409
	});
	const viewer = actor === 'ada' ? 'ben' : 'ada';
	expect((await previewState(viewer, { series, gym })).canSimulate).toBe(true);
	await previewCommand(viewer, { command: 'step', series, gym });
	const { data: after } = await client('ada').rpc('series_gym_board', args);
	expect(after.turns.filter((slot) => slot.species !== null)).toHaveLength(5);
	expect(after.turns.find((slot) => slot.number === turn.number).trainer).toBe(turn.trainer);
	await client('ada').rpc('control_series_draft', {
		...args,
		command: 'pause',
		expected_revision: after.revision
	});
	await expect(previewCommand(viewer, { command: 'step', series, gym })).rejects.toMatchObject({
		status: 409
	});
	expect((await previewState(viewer, { series, gym })).paused).toBe(true);
});

test('sample joining preserves host permissions and uses the ordinary invitation rules', async () => {
	const { data: series } = await client('ada').rpc('create_series', {
		series_name: 'Preview test'
	});
	await expect(previewState('ben', { series })).rejects.toMatchObject({ status: 404 });
	expect((await previewState('ada', { series })).canInvite).toBe(true);
	await previewCommand('ada', { command: 'invite', series });
	const { data: lobby } = await client('ben').rpc('series_lobby_snapshot', { target_id: series });
	expect(lobby.members).toHaveLength(3);
	expect((await previewState('ada', { series })).canInvite).toBe(false);
	await expect(previewCommand('ben', { command: 'invite', series })).rejects.toMatchObject({
		status: 409
	});
});

test('preview commands reject unknown identities, unauthenticated writes and invalid contexts', async () => {
	expect(trainerFromCookie('test-trainer=ada%40example.invalid')).toBe('ada');
	expect(trainerFromCookie('test-trainer=someone%40example.invalid')).toBeNull();
	expect(() => trainerFromCookie('test-trainer=%')).toThrow('Invalid local preview cookie.');
	await expect(
		previewCommand(null, { command: 'switch', trainer: 'guest' })
	).resolves.toMatchObject({
		trainer: 'guest'
	});
	await expect(
		previewCommand(null, { command: 'invite', series: samples[2].series })
	).rejects.toMatchObject({ status: 401 });
	await expect(
		previewCommand('ada', { command: 'switch', trainer: 'unknown' })
	).rejects.toMatchObject({ status: 400 });
	await expect(previewState('ada', { series: 'not-an-id' })).rejects.toMatchObject({ status: 400 });
});
