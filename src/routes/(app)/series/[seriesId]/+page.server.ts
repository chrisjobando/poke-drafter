import { fail, redirect } from '@sveltejs/kit';
import { fault, formatError } from '#lib/db/utils.ts';
import { SeriesCommand, StartGym } from '#lib/db/schema/SeriesSchema.ts';
import { getLobby, requireTrainer } from '#lib/server/series/lobby.ts';
import type { Actions } from './$types.js';

export const load = async ({ locals, params, url, depends }) => {
	depends(`series:${params.seriesId}`);
	return {
		lobby: await getLobby(locals, params.seriesId, url.origin),
		replaced: url.searchParams.has('replaced')
	};
};

export const actions: Actions = {
	start: async ({ locals, params, request }) => {
		await requireTrainer(locals);
		const body = await request.formData();
		const input = StartGym.safeParse({
			...Object.fromEntries(body),
			specialties: body.getAll('specialties'),
			opponents: body.getAll('opponent')
		});
		if (!input.success) {
			const errors = formatError(input.error);
			return fail(
				400,
				fault(errors.revision ? 'Refresh the series and try again.' : '', { errors })
			);
		}
		const { label, revision, specialties, leader, cap, opponents } = input.data;
		const args = {
			target_id: params.seriesId,
			gym_label: label,
			expected_revision: revision
		};
		const { data, error } =
			specialties.length || leader || cap || opponents.length
				? await locals.supabase.rpc('start_scouted_gym', {
						...args,
						specialties,
						leader,
						cap,
						opponents
					})
				: await locals.supabase.rpc('start_series_gym', args);
		if (error?.code === '42501') return fail(403, fault('Only the host can start a gym.'));
		if (error?.code === '40001')
			return fail(409, fault('The series changed. Check the roster and current gym.'));
		if (error?.code === '22023')
			return fail(
				409,
				fault('A gym needs at least two trainers and six available species per trainer.')
			);
		if (error || !data) {
			console.error('Starting gym failed', error?.code);
			return fail(500, fault('Could not start the gym. Try again.'));
		}
		redirect(303, `/series/${params.seriesId}/gyms/${data}`);
	},
	finish: async ({ locals, params, request }) => {
		await requireTrainer(locals);
		const input = SeriesCommand.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, fault('Refresh the series and try again.'));
		const { error } = await locals.supabase.rpc('finish_series', {
			target_id: params.seriesId,
			expected_revision: input.data.revision
		});
		if (error?.code === '42501') return fail(403, fault('Only the host can end the series.'));
		if (error?.code === '40001')
			return fail(409, fault('The series changed. Check the current gym.'));
		if (error) {
			console.error('Finishing series failed', error.code);
			return fail(500, fault('Could not end this series. Try again.'));
		}
		redirect(303, `/series/${params.seriesId}`);
	},
	replace: async ({ locals, params }) => {
		await requireTrainer(locals);
		const { error } = await locals.supabase.rpc('series_invite_code', {
			target_id: params.seriesId,
			replace_link: true
		});
		if (error) {
			if (error.code === '42501')
				return fail(403, fault('Only the lobby host can replace the link.'));
			console.error('Replacing invite failed', error.code);
			return fail(500, fault('Could not replace the link. Try again.'));
		}
		redirect(303, `/series/${params.seriesId}?replaced`);
	}
};
