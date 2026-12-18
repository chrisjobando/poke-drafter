import { RegisterSchema } from '#lib/db/schema/UserSchema.ts';
import { fault, formatError, success } from '#lib/db/utils.ts';
import { AuthApiError } from '@supabase/supabase-js';
import { fail } from '@sveltejs/kit';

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

		const { error: signUpError } = await supabase.auth.signUp({
			email: parsed.data.email,
			password: parsed.data.password,
			options: {
				emailRedirectTo: `${url.origin}/auth/confirm?next=/auth/create-profile`
			}
		});

		if (signUpError) {
			if (signUpError instanceof AuthApiError && signUpError.status === 400) {
				return fail(400, fault('Invalid credentials.', { email: parsed.data.email }));
			}

			return fail(500, fault(signUpError.message, { email: parsed.data.email }));
		}

		return success('Please check your email to confirm account creation.', {
			email: parsed.data.email
		});
	}
};
