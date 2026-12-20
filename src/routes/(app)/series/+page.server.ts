import { fail, redirect } from '@sveltejs/kit';
import { InviteInput, SeriesSchema } from '#lib/db/schema/SeriesSchema.ts';
import { fault, formatError } from '#lib/db/utils.ts';
import { listSeries, requireTrainer } from '#lib/server/series/lobby.ts';
import type { Actions } from './$types.js';

export const load = async ({ locals, depends }) => {
	depends('series:list');
	return { series: await listSeries(locals) };
};

export const actions: Actions = {
	invite: async ({ request }) => {
		const input = InviteInput.safeParse((await request.formData()).get('invite'));
		if (!input.success) return fail(400, fault('', { inviteError: input.error.issues[0].message }));
		redirect(303, `/join/${input.data}`);
	},
	create: async ({ locals, request }) => {
		await requireTrainer(locals);
		const body = await request.formData();
		const name = body.get('name');
		const parsed = SeriesSchema.safeParse({ name });
		if (!parsed.success) {
			return fail(400, fault('', { errors: formatError(parsed.error), name: String(name ?? '') }));
		}
		const { data, error } = await locals.supabase.rpc('create_series', {
			series_name: parsed.data.name
		});
		if (error || !data) {
			console.error('Creating series failed', error?.code);
			return fail(500, fault('Could not create the series. Try again.', parsed.data));
		}
		redirect(303, `/series/${data}`);
	}
};
