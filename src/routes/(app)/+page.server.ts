import { redirect } from '@sveltejs/kit';
import { afterAuth, inviteFrom } from '#lib/db/schema/SeriesSchema.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, locals }) => {
	if (inviteFrom(url) || (await locals.getClaims())) redirect(303, afterAuth(url));
	return {};
};
