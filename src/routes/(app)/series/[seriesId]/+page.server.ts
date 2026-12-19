import { fail, redirect } from '@sveltejs/kit';
import { fault } from '#lib/db/utils.ts';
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
