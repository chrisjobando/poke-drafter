import { fail, redirect } from '@sveltejs/kit';
import { SeriesSchema } from '#lib/db/schema/SeriesSchema.ts';
import { fault, formatError } from '#lib/db/utils.ts';
import { listSeries, requireTrainer } from '#lib/server/series/lobby.ts';
import type { Actions } from './$types.js';

export const load = async ({ locals }) => ({ series: await listSeries(locals) });

export const actions: Actions = {
	default: async ({ locals, request }) => {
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
