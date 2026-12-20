import { error, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ locals: { supabase, getClaims } }) => {
		if (await getClaims()) {
			const { error: failure } = await supabase.auth.signOut();
			if (failure) {
				console.error('Signing out failed', failure.code);
				error(500, 'Could not sign out. Please try again.');
			}
		}

		throw redirect(303, '/auth/signin');
	}
};
