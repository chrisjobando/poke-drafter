import { RegisterSchema } from '#lib/db/schema/UserSchema.ts';
import { inviteFrom, afterAuth } from '#lib/db/schema/SeriesSchema.ts';
import { fault, formatError, success } from '#lib/db/utils.ts';
import { AuthApiError } from '@supabase/supabase-js';
import { fail, redirect } from '@sveltejs/kit';

// Interfaces
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, url, locals: { supabase } }) => {
		const formData = await request.formData();
		const email = formData.get('email');

		const parsed = RegisterSchema.safeParse({
			email,
			password: formData.get('password'),
			confirm_password: formData.get('confirm_password')
		});

		if (!parsed.success) {
			return fail(
				400,
				fault('', { errors: formatError(parsed.error), email: String(email ?? '') })
			);
		}

		const invite = inviteFrom(url);
		const callback = new URL('/auth/confirm', url.origin);
		if (invite) callback.searchParams.set('invite', invite);
		else callback.searchParams.set('next', '/auth/create-profile');

		const { data, error: signUpError } = await supabase.auth.signUp({
			email: parsed.data.email,
			password: parsed.data.password,
			options: {
				emailRedirectTo: callback.href
			}
		});

		if (signUpError) {
			if (signUpError instanceof AuthApiError && signUpError.status === 400) {
				return fail(400, fault('Invalid credentials.', { email: parsed.data.email }));
			}

			return fail(500, fault(signUpError.message, { email: parsed.data.email }));
		}

		if (data.session) redirect(303, afterAuth(url, '/auth/create-profile'));
		return success('Please check your email to confirm account creation.', {
			email: parsed.data.email
		});
	}
};
