import { z } from 'zod';
import { TEAM_SIZE } from '#lib/constants.ts';
import { gymTypes } from '#lib/typeChart.ts';
import { findOpponent, opponentById } from '#lib/series/scouting.ts';
import { PortraitSchema } from './PortraitSchema.ts';

export const SeriesSchema = z.object({
	name: z.string().trim().min(1, 'Enter a series name.').max(64, 'Use up to 64 characters.')
});

export const InviteCode = z.string().regex(/^[0-9a-f]{64}$/);
export const InviteInput = z
	.string()
	.trim()
	.max(2048)
	.transform((value, ctx) => {
		// Only the code is used. Never navigate to a pasted URL.
		let code = value;
		if (URL.canParse(value)) {
			const url = new URL(value);
			if (url.protocol === 'https:' || url.protocol === 'http:') {
				code = /^\/join\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? '';
			}
		}
		if (InviteCode.safeParse(code).success) return code;
		ctx.addIssue({
			code: 'custom',
			message: 'Paste the full invite link or the 64-character code from your host.'
		});
		return z.NEVER;
	});

const counter = z.coerce.number().int().positive().max(2147483647);
export const SeriesCommand = z.object({ revision: counter });
export const ManageSeries = z.discriminatedUnion('command', [
	SeriesCommand.extend({ command: z.literal('rename'), name: SeriesSchema.shape.name }),
	SeriesCommand.extend({ command: z.literal('remove'), member: z.uuid() }),
	SeriesCommand.extend({ command: z.enum(['archive', 'restore']) })
]);
export const DraftControl = SeriesCommand.extend({ command: z.enum(['pause', 'resume', 'undo']) });
export const GymSpecialties = z
	.array(z.enum(gymTypes))
	.max(2, 'Choose up to two specialties.')
	.refine((types) => new Set(types).size === types.length, 'Choose distinct specialties.');
const opponent = z
	.string()
	.trim()
	.max(64)
	.transform((name, ctx) => {
		if (!name) return null;
		const entry = findOpponent(name);
		if (entry) return entry.id;
		ctx.addIssue({
			code: 'custom',
			message: `Unknown opponent: ${name}. Choose a name from the list.`
		});
		return z.NEVER;
	});
export const PreviewGym = SeriesCommand.extend({
	label: z.string().trim().max(64, 'Use up to 64 characters.'),
	specialties: GymSpecialties.default([]),
	leader: z.string().trim().max(64, 'Use up to 64 characters.').default(''),
	cap: z.preprocess(
		(value) => (value === '' ? undefined : value),
		z.coerce.number().int().min(1).max(100).optional()
	),
	opponents: z
		.array(opponent)
		.max(TEAM_SIZE)
		.default([])
		.transform((ids) => ids.filter((id) => id !== null))
});
export const StartGym = PreviewGym.extend({
	label: PreviewGym.shape.label.min(1, 'Enter a gym name.')
});

export const ScoutingSnapshot = z.object({
	types: GymSpecialties,
	leader: z.string().nullable(),
	levelCap: z.int().min(1).max(100).nullable(),
	team: z
		.array(z.int())
		.max(TEAM_SIZE)
		.transform((ids) => ids.map(opponentById))
});
export const LobbyPreview = ScoutingSnapshot.extend({ label: z.string() });
export const SpeciesName = z.string().trim().min(1).max(64);
export const SeriesPick = SeriesCommand.extend({ turn: counter, pokemon_name: SpeciesName });
export const GymOutcome = z.enum(['pending', 'win', 'loss']);
const positive = z.int().positive();
export const LobbySnapshot = z.object({
	name: z.string(),
	host_id: z.uuid(),
	status: z.enum(['lobby', 'active', 'complete']),
	archived: z.boolean(),
	revision: positive,
	gym_preview: LobbyPreview.nullable(),
	members: z
		.array(
			z.object({
				trainer_id: z.uuid(),
				display_name: z.string(),
				portrait: PortraitSchema.nullable()
			})
		)
		.min(1),
	gyms: z.array(
		z.object({
			id: z.uuid(),
			position: positive,
			label: z.string(),
			gym_types: GymSpecialties,
			completed_at: z.string().nullable(),
			paused: z.boolean(),
			results: z.record(z.uuid(), GymOutcome),
			// Turn number, round, zero-based roster seat, national species ID.
			turns: z.array(z.tuple([positive, positive, z.int().nonnegative(), positive.nullable()]))
		})
	)
});
export type LobbySnapshot = z.output<typeof LobbySnapshot>;

export const RecordGymResult = z.object({
	trainer: z.uuid(),
	expected: GymOutcome,
	outcome: GymOutcome
});

export function inviteFrom(url: URL) {
	const parsed = InviteCode.safeParse(url.searchParams.get('invite'));
	return parsed.success ? parsed.data : null;
}

export function afterAuth(url: URL, fallback = '/series') {
	const invite = inviteFrom(url);
	return invite ? `/join/${invite}` : fallback;
}
