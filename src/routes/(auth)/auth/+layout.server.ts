import { redirect } from '@sveltejs/kit';
import { afterAuth, inviteFrom } from '#lib/db/schema/SeriesSchema.ts';
import { oauthNotice } from '#lib/auth.ts';

// Interfaces
import type { LayoutServerLoad } from './$types';

const authRoutes = [
	'/auth/create-profile',
	'/auth/signout',
	'/auth/reset-password',
	'/auth/forgot-password'
];

export const load: LayoutServerLoad = async ({ url, locals: { getClaims } }) => {
	const claims = await getClaims();

	// If user is signed in and not currently signing out,
	// do not allow them to access auth pages
	if (claims && !authRoutes.includes(url.pathname)) {
		throw redirect(303, afterAuth(url));
	}
	return { invite: inviteFrom(url), oauthNotice: oauthNotice(url) };
};
