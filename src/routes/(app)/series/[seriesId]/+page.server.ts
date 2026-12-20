import { fail, redirect } from '@sveltejs/kit';
import { fault, formatError, success } from '#lib/db/utils.ts';
import { ManageSeries, PreviewGym, SeriesCommand, StartGym } from '#lib/db/schema/SeriesSchema.ts';
import { getLobby, requireTrainer } from '#lib/server/series/lobby.ts';
import { previewPokemon } from '#lib/server/series/preview.ts';
import type { Actions } from './$types.js';

export const load = async ({ locals, params, url, depends }) => {
	depends(`series:${params.seriesId}`);
	return {
		lobby: await getLobby(locals, params.seriesId, url.origin),
		replaced: url.searchParams.has('replaced')
	};
};

async function gymFields(request: Request) {
	const body = await request.formData();
	return {
		...Object.fromEntries(body),
		specialties: body.getAll('specialties'),
		opponents: body.getAll('opponent')
	};
}

export const actions: Actions = {
	manage: async ({ locals, params, request }) => {
		await requireTrainer(locals);
		const input = ManageSeries.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) {
			const errors = formatError(input.error);
			return fail(
				400,
				fault(
					'name' in errors && errors.name ? errors.name : 'Check the series settings and try again.'
				)
			);
		}
		const change = input.data;
		const { data, error } = await locals.supabase.rpc('manage_series', {
			target_id: params.seriesId,
			expected_revision: change.revision,
			command: change.command,
			new_name: change.command === 'rename' ? change.name : undefined,
			member_id: change.command === 'remove' ? change.member : undefined
		});
		if (error?.code === '42501') return fail(403, fault('Only the host can manage the series.'));
		if (error?.code === '40001' || error?.code === '22023')
			return fail(
				409,
				fault('The series changed. Review the latest settings before trying again.')
			);
		if (error || !data) {
			console.error('Managing series failed', error?.code);
			return fail(500, fault('Could not save the series settings. Try again.'));
		}
		const messages = {
			rename: 'Series renamed.',
			remove: 'Trainer removed. Share the new invitation link with anyone still joining.',
			archive: 'Series archived for all trainers.',
			restore: 'Series restored for all trainers.'
		};
		return success(messages[change.command]);
	},
	previewPokemon: ({ locals, params, request }) => previewPokemon(locals, request, params.seriesId),
	share: async ({ locals, params, request }) => {
		await requireTrainer(locals);
		const input = PreviewGym.safeParse(await gymFields(request));
		if (!input.success) {
			const errors = formatError(input.error);
			return fail(400, fault(errors.opponents ?? 'Check the gym settings to update the preview.'));
		}
		const { label, revision, specialties, leader, cap, opponents } = input.data;
		const { data, error } = await locals.supabase.rpc('share_gym_preview', {
			target_id: params.seriesId,
			expected_revision: revision,
			gym_label: label,
			specialties,
			leader,
			cap,
			opponents
		});
		if (error?.code === '42501') return fail(403, fault('Only the host can share settings.'));
		if (error?.code === '40001')
			return fail(409, fault('The series changed. Review your settings and retry.'));
		if (error || !data) {
			console.error('Sharing gym preview failed', error?.code);
			return fail(500, fault('Could not share gym settings.'));
		}
		return success('Preview shared.', { revision: data });
	},
	start: async ({ locals, params, request }) => {
		await requireTrainer(locals);
		const input = StartGym.safeParse(await gymFields(request));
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
