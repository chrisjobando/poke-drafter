import { CreateTrainerSchema } from '#lib/db/schema/UserSchema.ts';
import { afterAuth, inviteFrom } from '#lib/db/schema/SeriesSchema.ts';
import { fault, formatError } from '#lib/db/utils.ts';
import { fail, redirect } from '@sveltejs/kit';

import type { Actions } from './$types.js';

export const load = async ({ url, locals: { getTrainer, getClaims } }) => {
	const invite = inviteFrom(url);
	if (invite && !(await getClaims())) redirect(303, `/auth/signin?invite=${invite}`);
	const trainerData = await getTrainer();

	if (trainerData) {
		throw redirect(307, afterAuth(url));
	}
};

export const actions: Actions = {
	default: async ({ request, url, locals: { supabase, getClaims } }) => {
		const formData = await request.formData();
		const name = formData.get('name');

		const parsed = CreateTrainerSchema.safeParse({ name });

		if (!parsed.success) {
			return fail(400, fault('', { errors: formatError(parsed.error), name: String(name ?? '') }));
		}

		const claims = await getClaims();

		if (!claims) {
			const invite = inviteFrom(url);
			throw redirect(303, invite ? `/auth/signin?invite=${invite}` : '/auth/signup');
		}

		const { error: createTrainerError } = await supabase
			.from('trainers')
			.insert({ auth_id: claims.sub, display_name: parsed.data.name });

		// unique_violation on auth_id: this account already has a profile
		if (createTrainerError && createTrainerError.code !== '23505') {
			return fail(500, fault(createTrainerError.message, { name: parsed.data.name }));
		}

		throw redirect(303, afterAuth(url));
	}
};
