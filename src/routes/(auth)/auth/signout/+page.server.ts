import { redirect } from '@sveltejs/kit';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ locals: { supabase, getClaims } }) => {
		if (await getClaims()) {
			await supabase.auth.signOut();
		}

		throw redirect(303, '/auth/signin');
	}
};
