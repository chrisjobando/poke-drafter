import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import { createBrowserClient, createServerClient, isBrowser } from '@supabase/ssr';

// Interfaces
import type { Database } from '#lib/db/types.ts';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ fetch, data, depends }) => {
	depends('supabase:auth');

	const supabase = isBrowser()
		? createBrowserClient<Database>(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, {
				global: { fetch }
			})
		: createServerClient<Database>(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, {
				global: { fetch },
				cookies: {
					getAll: () => data.cookies
				}
			});

	// On the server, reuse the claims hooks.server.ts already verified; in the browser, verify them here
	let claims = data.claims;

	if (isBrowser()) {
		const { data: claimsData, error } = await supabase.auth.getClaims();
		claims = error ? null : (claimsData?.claims ?? null);
	}

	return { supabase, claims, profile: claims?.sub === data.claims?.sub ? data.profile : null };
};
