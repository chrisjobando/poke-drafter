import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ cookies, locals: { getClaims } }) => {
	return {
		cookies: cookies.getAll(),
		// Already verified in hooks.server.ts; +layout.ts reuses it during server rendering
		claims: await getClaims()
	};
};
