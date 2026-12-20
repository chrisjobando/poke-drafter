import { fail } from '@sveltejs/kit';
import { PortraitSchema } from '#lib/db/schema/PortraitSchema.ts';
import { CreateTrainerSchema } from '#lib/db/schema/UserSchema.ts';
import { fault, formatError, success } from '#lib/db/utils.ts';
import { requireProfile } from '#lib/server/series/lobby.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const profile = await requireProfile(locals);
	return {
		name: profile.display_name,
		email: (await locals.getClaims())?.email,
		portrait: profile.portrait
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		await requireProfile(locals);
		const { name, ...appearance } = Object.fromEntries(await request.formData());
		const input = CreateTrainerSchema.safeParse({ name });
		const portrait = PortraitSchema.safeParse(appearance);
		if (!input.success || !portrait.success) {
			return fail(
				400,
				fault(portrait.success ? '' : 'Choose a valid option for each portrait setting.', {
					name: String(name ?? ''),
					portrait: portrait.data,
					errors: input.success ? undefined : formatError(input.error)
				})
			);
		}
		const profile = { name: input.data.name, portrait: portrait.data };
		const { error } = await locals.supabase.rpc('save_trainer_profile', {
			trainer_name: profile.name,
			portrait: profile.portrait
		});
		if (error) {
			console.error('Updating trainer profile failed', error.code);
			return fail(500, fault('Could not save your profile. Try again.', profile));
		}
		return success('Trainer profile saved.', profile);
	}
};
