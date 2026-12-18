import { redirect } from '@sveltejs/kit';

import type { EmailOtpType } from '@supabase/supabase-js';

export const GET = async (event) => {
	const {
		url,
		locals: { supabase }
	} = event;
	// Supabase's default email link returns a PKCE `code`; a customized template can send `token_hash`
	const code = url.searchParams.get('code');
	const token_hash = url.searchParams.get('token_hash');
	const type = (url.searchParams.get('type') ?? 'email') as EmailOtpType;
	let next = url.searchParams.get('next') ?? '/';

	if (code || token_hash) {
		const { error } = code
			? await supabase.auth.exchangeCodeForSession(code)
			: await supabase.auth.verifyOtp({ token_hash: token_hash as string, type });

		if (error) {
			next = `/auth/signin${next ? '?next=' + next : ''}`;
		}
	}

	throw redirect(303, `/${next.slice(1)}`);
};
