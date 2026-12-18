import { CreateTrainerSchema } from '#lib/db/schema/UserSchema.ts';
import { fault, formatError } from '#lib/db/utils.ts';
import { AuthApiError } from '@supabase/supabase-js';
import { fail, redirect } from '@sveltejs/kit';
import { ZodError } from 'zod';

import type { Actions } from './$types.js';

export const load = async ({ locals: { getTrainer } }) => {
	const trainerData = await getTrainer();

	if (trainerData) {
		throw redirect(307, '/');
	}
};

export const actions: Actions = {
	default: async ({ request, locals: { supabase, getClaims } }) => {
		const formData = await request.formData();
		const display_name = formData.get('name') as string;

		try {
			CreateTrainerSchema.parse({ name: display_name });
		} catch (err) {
			if (err instanceof ZodError) {
				const errors = formatError(err);
				return fail(400, fault('', { errors, display_name }));
			}
		}

		const claims = await getClaims();

		if (!claims) {
			throw redirect(303, '/auth/signup');
		}

		const auth_id = claims.sub;

		const { error: createTrainerError } = await supabase
			.from('trainers')
			.insert({ auth_id, display_name });

		if (createTrainerError) {
			if (createTrainerError instanceof AuthApiError && createTrainerError.status === 400) {
				return fail(400, fault('Invalid credentials.', { display_name }));
			}

			return fail(500, fault(createTrainerError.message, { display_name }));
		}

		throw redirect(303, '/');
	}
};
