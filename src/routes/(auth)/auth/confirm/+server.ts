import { redirect } from '@sveltejs/kit';
import { afterAuth, inviteFrom } from '#lib/db/schema/SeriesSchema.ts';

import type { EmailOtpType } from '@supabase/supabase-js';

// Only paths on this site: "//host" and "/\host" are treated as other origins by browsers
function safeNextPath(next: string | null) {
	return next?.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/';
}

export const GET = async (event) => {
	const {
		url,
		locals: { supabase }
	} = event;
	// Supabase's default email link returns a PKCE `code`; a customized template can send `token_hash`
	const code = url.searchParams.get('code');
	const token_hash = url.searchParams.get('token_hash');
	const type = (url.searchParams.get('type') ?? 'email') as EmailOtpType;
	const invite = inviteFrom(url);
	const recovery = type === 'recovery' || url.searchParams.get('next') === '/auth/reset-password';
	const expired = `/auth/forgot-password?expired=1${invite ? `&invite=${invite}` : ''}`;

	if (code || token_hash) {
		const { error } = code
			? await supabase.auth.exchangeCodeForSession(code)
			: await supabase.auth.verifyOtp({ token_hash: token_hash as string, type });

		if (error) {
			if (recovery) redirect(303, expired);
			throw redirect(303, invite ? `/auth/signin?invite=${invite}` : '/auth/signin');
		}
	}

	if (recovery) {
		if (!code && !token_hash) redirect(303, expired);
		redirect(303, invite ? `/auth/reset-password?invite=${invite}` : '/auth/reset-password');
	}
	throw redirect(303, afterAuth(url, safeNextPath(url.searchParams.get('next'))));
};
