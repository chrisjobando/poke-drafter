import { submitTrainerProfile } from '#lib/server/trainerProfile.ts';
import { requireProfile } from '#lib/server/series/lobby.ts';
import { error } from '@sveltejs/kit';
import { oauthNotice } from '#lib/auth.ts';
import { version } from '../../../../package.json';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const profile = await requireProfile(locals);
	const { data, error: identitiesError } = await locals.supabase.auth.getUserIdentities();
	if (identitiesError) {
		console.error('Loading sign-in methods failed', identitiesError.code);
		error(500, 'Could not load your sign-in methods. Please refresh.');
	}
	return {
		version,
		name: profile.display_name,
		email: (await locals.getClaims())?.email,
		portrait: profile.portrait,
		connectedProviders: data.identities.map((identity) => identity.provider),
		oauthNotice: oauthNotice(url)
	};
};

export const actions: Actions = {
	default: async (event) => {
		await requireProfile(event.locals);
		return submitTrainerProfile(event, 'save_trainer_profile');
	}
};
