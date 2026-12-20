import { fail } from '@sveltejs/kit';
import { inviteFrom } from '#lib/db/schema/SeriesSchema.ts';
import { RecoveryEmailSchema } from '#lib/db/schema/UserSchema.ts';
import { fault, formatError, success } from '#lib/db/utils.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({ expired: url.searchParams.has('expired') });

export const actions: Actions = {
	default: async ({ request, url, locals }) => {
		const email = (await request.formData()).get('email');
		const input = RecoveryEmailSchema.safeParse({ email });
		if (!input.success) {
			return fail(400, fault('', { errors: formatError(input.error), email: String(email ?? '') }));
		}
		const callback = new URL('/auth/confirm', url.origin);
		callback.searchParams.set('next', '/auth/reset-password');
		const invite = inviteFrom(url);
		if (invite) callback.searchParams.set('invite', invite);
		const { error } = await locals.supabase.auth.resetPasswordForEmail(input.data.email, {
			redirectTo: callback.href
		});
		if (error) {
			console.error('Requesting password recovery failed', error.code);
			if (error.status === 429)
				return fail(429, fault('Too many requests. Wait a few minutes and try again.', input.data));
			return fail(
				503,
				fault('Could not request a reset link. Please try again later.', input.data)
			);
		}
		return success('If this email belongs to an account, a reset link is on its way.');
	}
};
