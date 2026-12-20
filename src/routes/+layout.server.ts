import { isHttpError } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ cookies, locals, depends }) => {
	depends('supabase:auth');
	const claims = await locals.getClaims();
	let profile = null;
	if (claims) {
		try {
			const trainer = await locals.getTrainer();
			if (trainer) profile = { name: trainer.display_name, portrait: trainer.portrait };
		} catch (error) {
			// A logged profile read failure must not take down recovery or the root error page.
			if (!isHttpError(error, 500)) throw error;
		}
	}
	return {
		cookies: cookies.getAll(),
		profile,
		// Already verified in hooks.server.ts; +layout.ts reuses it during server rendering
		claims
	};
};
