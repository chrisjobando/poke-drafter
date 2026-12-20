import { afterAuth, inviteFrom } from '#lib/db/schema/SeriesSchema.ts';
import { submitTrainerProfile } from '#lib/server/trainerProfile.ts';
import { redirect } from '@sveltejs/kit';

import type { Actions } from './$types.js';

export const load = async ({ url, locals: { getTrainer, getClaims } }) => {
	const invite = inviteFrom(url);
	if (invite && !(await getClaims())) redirect(303, `/auth/signin?invite=${invite}`);
	const trainerData = await getTrainer();

	if (trainerData) {
		throw redirect(307, afterAuth(url));
	}
};

export const actions: Actions = {
	default: async (event) => {
		if (!(await event.locals.getClaims())) {
			const invite = inviteFrom(event.url);
			throw redirect(303, invite ? `/auth/signin?invite=${invite}` : '/auth/signup');
		}

		const result = await submitTrainerProfile(event, 'create_trainer_profile');
		if ('status' in result) return result;
		redirect(303, afterAuth(event.url));
	}
};
