import { error, fail, redirect } from '@sveltejs/kit';
import { InviteCode } from '#lib/db/schema/SeriesSchema.ts';
import { fault } from '#lib/db/utils.ts';
import { requireProfile, requireTrainer } from '#lib/server/series/lobby.ts';
import type { Actions } from './$types.js';

const unavailable = 'This invite is invalid or closed. Ask the host for a new link.';

export const load = async ({ locals, params }) => {
	if (!InviteCode.safeParse(params.code).success) return { name: null, unavailable };
	const trainer = await requireProfile(locals, params.code);
	const { data, error: failure } = await locals.supabase.rpc('preview_series_invite', {
		invite_code: params.code
	});
	if (failure) {
		console.error('Loading invitation failed', failure.code);
		error(500, 'Could not check the invitation. Try again.');
	}
	return { name: data, trainerName: trainer.display_name, unavailable };
};

export const actions: Actions = {
	default: async ({ locals, params }) => {
		if (!InviteCode.safeParse(params.code).success) return fail(400, fault(unavailable));
		await requireTrainer(locals, params.code);
		const { data, error } = await locals.supabase.rpc('join_series', {
			invite_code: params.code
		});
		if (error?.code === 'P0002') return fail(409, fault(unavailable));
		if (error || !data) {
			console.error('Joining series failed', error?.code);
			return fail(500, fault('Could not join this series. Try again.'));
		}
		redirect(303, `/series/${data}`);
	}
};
