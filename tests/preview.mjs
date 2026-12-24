import { z } from 'zod';
import { catalog } from '#lib/series/catalog.ts';
import { createServerClient, claimsFor } from './database.mjs';

const trainers = [
	{ value: 'ada', label: 'Ada' },
	{ value: 'ben', label: 'Ben' },
	{ value: 'cam', label: 'Cam' }
];
const context = z.object({
	series: z.uuid().nullish(),
	gym: z.uuid().nullish()
});
const command = z.discriminatedUnion('command', [
	z.object({ command: z.literal('switch'), trainer: z.enum(['ada', 'ben', 'cam', 'guest']) }),
	context.extend({ command: z.literal('invite'), series: z.uuid() }),
	context.extend({ command: z.literal('step'), series: z.uuid(), gym: z.uuid() })
]);

export class PreviewError extends Error {
	constructor(status, message) {
		super(message);
		this.status = status;
	}
}

function clientFor(trainer) {
	if (!trainers.some(({ value }) => value === trainer)) {
		throw new PreviewError(400, 'Choose one of the sample trainers.');
	}
	return createServerClient('http://127.0.0.1', 'local-fixture', {
		cookies: {
			getAll: () => [{ name: 'test-trainer', value: `${trainer}@example.invalid` }],
			setAll: () => {
				throw new Error('Sample RPCs must not change the browser identity.');
			}
		}
	});
}

async function rpc(trainer, name, args) {
	const result = await clientFor(trainer).rpc(name, args);
	if (result.error) {
		const status = { 42501: 403, 40001: 409, 22023: 400 }[result.error.code] ?? 500;
		throw new PreviewError(status, result.error.message);
	}
	return result.data;
}

async function identities() {
	return Promise.all(
		trainers.map(async (trainer) => {
			const client = clientFor(trainer.value);
			const claims = claimsFor(`${trainer.value}@example.invalid`);
			const { data } = await client
				.from('trainers')
				.select()
				.eq('auth_id', claims.sub)
				.maybeSingle();
			if (!data) throw new Error('Sample trainer profile is missing.');
			return { ...trainer, id: data.id };
		})
	);
}

async function lobby(trainer, series) {
	const snapshot = await rpc(trainer, 'series_lobby_snapshot', { target_id: series });
	if (!snapshot)
		throw new PreviewError(404, 'This series is not available to the selected trainer.');
	return snapshot;
}

async function invite(trainer, series) {
	const snapshot = await lobby(trainer, series);
	const people = await identities();
	const viewer = people.find(({ value }) => value === trainer);
	if (snapshot.host_id !== viewer.id || snapshot.status !== 'lobby') {
		throw new PreviewError(409, 'Only the host can add sample trainers before the first gym.');
	}
	const code = await rpc(trainer, 'series_invite_code', { target_id: series });
	for (const person of people) {
		if (!snapshot.members.some((member) => member.trainer_id === person.id)) {
			await rpc(person.value, 'join_series', { invite_code: code });
		}
	}
}

async function pickNext(trainer, series, gym, allowOwn = false) {
	const board = await rpc(trainer, 'series_gym_board', { target_id: series, target_gym: gym });
	if (!board) throw new PreviewError(404, 'This gym is not available to the selected trainer.');
	if (board.paused || board.complete) {
		throw new PreviewError(
			409,
			board.paused ? 'Resume the draft first.' : 'The draft is complete.'
		);
	}
	const turn = board.turns.find((slot) => slot.species === null);
	if (!turn) throw new PreviewError(409, 'The draft is complete.');
	const people = await identities();
	const next = people.find(({ id }) => id === turn.trainer);
	if (!next) throw new PreviewError(409, 'The next trainer is not a sample participant.');
	if (!allowOwn && next.value === trainer) {
		throw new PreviewError(409, 'It is your turn. Make your pick in the app.');
	}
	const used = new Set([...board.turns, ...board.previous].map((slot) => slot.species));
	const species = [...catalog.keys()].find((id) => !used.has(id));
	if (species === undefined) throw new PreviewError(409, 'No species remain.');
	await rpc(next.value, 'pick_series_species', {
		target_id: series,
		target_gym: gym,
		expected_turn: turn.number,
		expected_revision: board.revision,
		species
	});
	return `${next.label} drafted ${catalog.get(species).name}.`;
}

let seeded;
export function seedPreview() {
	return (seeded ??= seed());
}

async function seed() {
	const samples = [];
	for (const [name, label, type, count] of [
		['Preview - Gym results and history', 'Pewter Gym', 'Rock', 18],
		['Preview - Live draft', 'Cerulean Gym', 'Water', 4],
		['Preview - New series setup', 'Cinnabar Gym', 'Fire', 0]
	]) {
		const series = await rpc('ada', 'create_series', { series_name: name });
		await invite('ada', series);
		const snapshot = await lobby('ada', series);
		const settings = {
			target_id: series,
			expected_revision: snapshot.revision,
			gym_label: label,
			specialties: [type],
			leader: type === 'Rock' ? 'Brock' : type === 'Water' ? 'Misty' : 'Blaine',
			opponents: type === 'Rock' ? [74, 95] : type === 'Water' ? [120, 121] : [58, 59]
		};
		if (!count) {
			await rpc('ada', 'share_gym_preview', settings);
			samples.push({ name, series, gym: null });
			continue;
		}
		const gym = await rpc('ada', 'start_scouted_gym', settings);
		for (let i = 0; i < count; i++) await pickNext('ada', series, gym, true);
		if (count === 18) {
			for (const trainer of await identities()) {
				await rpc('ada', 'record_gym_result', {
					target_id: series,
					target_gym: gym,
					target_trainer: trainer.id,
					expected_outcome: 'pending',
					result: trainer.value === 'ben' ? 'loss' : 'win'
				});
			}
		}
		samples.push({ name, series, gym });
	}
	return samples;
}

export async function previewState(trainer, input = {}) {
	const parsed = context.safeParse(input);
	if (!parsed.success) throw new PreviewError(400, 'Invalid series or gym.');
	const { series = null, gym = null } = parsed.data;
	const state = {
		trainer,
		trainers,
		series,
		gym,
		canInvite: false,
		canSimulate: false,
		activeTrainer: null,
		paused: false,
		complete: false
	};
	if (!trainer || !series) return state;
	const snapshot = await lobby(trainer, series);
	const people = await identities();
	const viewer = people.find(({ value }) => value === trainer);
	state.canInvite =
		snapshot.host_id === viewer.id &&
		snapshot.status === 'lobby' &&
		people.some((person) => !snapshot.members.some((member) => member.trainer_id === person.id));
	if (gym) {
		const board = await rpc(trainer, 'series_gym_board', { target_id: series, target_gym: gym });
		if (!board) throw new PreviewError(404, 'Gym not found.');
		const turn = board.turns.find((slot) => slot.species === null);
		const next = people.find(({ id }) => id === turn?.trainer);
		state.activeTrainer = next?.value ?? null;
		state.paused = board.paused;
		state.complete = board.complete;
		state.canSimulate = !!next && next.value !== trainer && !board.paused && !board.complete;
	}
	return state;
}

export async function previewCommand(trainer, input) {
	const parsed = command.safeParse(input);
	if (!parsed.success) throw new PreviewError(400, 'Invalid preview command.');
	const action = parsed.data;
	if (action.command === 'switch') {
		return { message: 'Sample trainer changed.', trainer: action.trainer };
	}
	if (!trainer) throw new PreviewError(401, 'Select a sample trainer first.');
	if (action.command === 'invite') {
		await invite(trainer, action.series);
		return { message: 'Sample trainers joined the series.' };
	}
	return { message: await pickNext(trainer, action.series, action.gym) };
}

export function trainerFromCookie(cookie = '') {
	const email = cookie.match(/(?:^|; )test-trainer=([^;]+)/)?.[1];
	if (!email) return null;
	let decoded;
	try {
		decoded = decodeURIComponent(email);
	} catch {
		throw new PreviewError(400, 'Invalid local preview cookie.');
	}
	return trainers.find(({ value }) => `${value}@example.invalid` === decoded)?.value ?? null;
}
