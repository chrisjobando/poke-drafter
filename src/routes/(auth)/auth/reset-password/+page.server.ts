import { fail, redirect } from '@sveltejs/kit';
import { inviteFrom } from '#lib/db/schema/SeriesSchema.ts';
import { NewPasswordSchema } from '#lib/db/schema/UserSchema.ts';
import { fault, formatError, success } from '#lib/db/utils.ts';
import type { Actions, PageServerLoad } from './$types';

async function requireAccount(locals: App.Locals, url: URL) {
	const claims = await locals.getClaims();
	if (!claims) {
		const invite = inviteFrom(url);
		redirect(303, `/auth/forgot-password?expired=1${invite ? `&invite=${invite}` : ''}`);
	}
	return claims;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const claims = await requireAccount(locals, url);
	return { email: claims.email };
};

export const actions: Actions = {
	default: async ({ request, locals, url }) => {
		await requireAccount(locals, url);
		const input = NewPasswordSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, fault('', { errors: formatError(input.error) }));

		const { error } = await locals.supabase.auth.updateUser({ password: input.data.password });
		if (error) {
			if (error.code === 'same_password')
				return fail(400, fault('Choose a password different from the current one.'));
			if (error.code === 'weak_password')
				return fail(400, fault('Choose a stronger password and try again.'));
			console.error('Updating password failed', error.code);
			return fail(
				400,
				fault('Could not update your password. Request a fresh reset link and try again.')
			);
		}
		return success('Your password has been updated.');
	}
};
