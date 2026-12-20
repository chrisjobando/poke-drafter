import { fail, type RequestEvent } from '@sveltejs/kit';
import { defaultPortrait, PortraitSchema } from '#lib/db/schema/PortraitSchema.ts';
import { CreateTrainerSchema } from '#lib/db/schema/UserSchema.ts';
import { fault, formatError, success } from '#lib/db/utils.ts';

export async function submitTrainerProfile(
	{ request, locals }: Pick<RequestEvent, 'request' | 'locals'>,
	command: 'create_trainer_profile' | 'save_trainer_profile'
) {
	const { name, ...appearance } = Object.fromEntries(await request.formData());
	const input = CreateTrainerSchema.safeParse({ name });
	const portrait = PortraitSchema.safeParse(
		command === 'create_trainer_profile' && !Object.keys(appearance).length
			? defaultPortrait
			: appearance
	);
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
	const { error } = await locals.supabase.rpc(command, {
		trainer_name: profile.name,
		portrait: profile.portrait
	});
	if (error) {
		console.error('Saving trainer profile failed', error.code);
		return fail(500, fault('Could not save your profile. Try again.', profile));
	}
	return success('Trainer profile saved.', profile);
}
