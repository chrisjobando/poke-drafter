import { LoginSchema } from '#lib/db/schema/UserSchema.ts';
import { afterAuth } from '#lib/db/schema/SeriesSchema.ts';
import { fault, formatError } from '#lib/db/utils.ts';
import { AuthApiError } from '@supabase/supabase-js';
import { fail, redirect } from '@sveltejs/kit';

import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, url, locals: { supabase } }) => {
		const formData = await request.formData();
		const email = formData.get('email');

		const parsed = LoginSchema.safeParse({ email, password: formData.get('password') });

		if (!parsed.success) {
			return fail(
				400,
				fault('', { errors: formatError(parsed.error), email: String(email ?? '') })
			);
		}

		const { error: signInError } = await supabase.auth.signInWithPassword(parsed.data);

		if (signInError) {
			if (signInError instanceof AuthApiError && signInError.status === 400) {
				return fail(400, fault('Email or Password is incorrect.', { email: parsed.data.email }));
			}

			return fail(500, fault(signInError.message, { email: parsed.data.email }));
		}

		throw redirect(303, afterAuth(url));
	}
};
