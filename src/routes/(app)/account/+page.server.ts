import { submitTrainerProfile } from '#lib/server/trainerProfile.ts';
import { requireProfile } from '#lib/server/series/lobby.ts';
import { version } from '../../../../package.json';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const profile = await requireProfile(locals);
	return {
		version,
		name: profile.display_name,
		email: (await locals.getClaims())?.email,
		portrait: profile.portrait
	};
};

export const actions: Actions = {
	default: async (event) => {
		await requireProfile(event.locals);
		return submitTrainerProfile(event, 'save_trainer_profile');
	}
};
