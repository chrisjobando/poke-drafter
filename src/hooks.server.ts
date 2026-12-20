import { error, redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import { createServerClient } from '@supabase/ssr';

import type { Database } from '#lib/db/types.ts';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.supabase = createServerClient<Database>(
		PUBLIC_SUPABASE_URL,
		PUBLIC_SUPABASE_ANON_KEY,
		{
			cookies: {
				getAll: () => event.cookies.getAll(),
				setAll: (cookiesToSet, headers) => {
					// SvelteKit requires an explicit path; '/' matches the previous behavior
					cookiesToSet.forEach(({ name, value, options }) => {
						event.cookies.set(name, value, { ...options, path: '/' });
					});

					if (Object.keys(headers).length > 0) {
						event.setHeaders(headers);
					}
				}
			}
		}
	);

	// Unlike getSession(), getClaims() verifies the JWT instead of trusting the cookie.
	// Resolve it once, up front: an expired session is refreshed here, while the refreshed cookies
	// can still be written. Root +layout.server.ts then hands those fresh cookies to +layout.ts,
	// whose server-side client can't write cookies and must never refresh a token itself.
	const claimsResult = await event.locals.supabase.auth.getClaims();
	const claims = claimsResult.error || !claimsResult.data ? null : claimsResult.data.claims;

	event.locals.getClaims = async () => claims;

	event.locals.getTrainer = async () => {
		if (!claims) {
			// 303 so a signed-out form submission isn't re-POSTed to the sign-in action
			throw redirect(303, '/auth/signin');
		}

		const { data, error: failure } = await event.locals.supabase
			.from('trainers')
			.select('*')
			.eq('auth_id', claims.sub)
			.maybeSingle();
		if (failure) {
			console.error('Loading trainer profile failed', failure.code);
			error(500, 'Could not load your trainer profile.');
		}
		return data;
	};

	const response = await resolve(event, {
		filterSerializedResponseHeaders(name) {
			return name === 'content-range' || name === 'x-supabase-api-version';
		}
	});
	// Supabase may already have set Cache-Control while refreshing the session.
	if (
		event.route?.id?.startsWith('/(app)/series') ||
		event.route?.id === '/(app)/account' ||
		event.route?.id?.startsWith('/(auth)/auth/') ||
		event.route?.id === '/(app)/join/[code]' ||
		event.url?.searchParams.has('invite')
	) {
		if (!response.headers.get('cache-control')?.includes('no-store'))
			response.headers.set('cache-control', 'private, no-store');
		// Hide invite paths and queries but keep the Origin required for native form posts.
		response.headers.set('referrer-policy', 'strict-origin');
	}
	return response;
};
