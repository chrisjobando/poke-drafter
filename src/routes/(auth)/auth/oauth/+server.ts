import { error, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { OAuthProviderSchema, OAuthSchema } from '#lib/db/schema/UserSchema.ts';
import { afterAuth, inviteFrom, InviteCode } from '#lib/db/schema/SeriesSchema.ts';
import type { RequestHandler } from './$types';

const cookieName = 'pd-oauth';
const cookiePath = '/auth/oauth';
const context = z.object({
	provider: OAuthProviderSchema,
	invite: InviteCode.or(z.literal(''))
});
const PendingOAuth = z.discriminatedUnion('intent', [
	context.extend({ intent: z.literal('signin'), userId: z.literal('') }),
	context.extend({ intent: z.literal('link'), userId: z.uuid() })
]);

export const POST: RequestHandler = async ({ request, url, cookies, locals }) => {
	if (request.headers.get('origin') !== url.origin) error(403, 'Start sign-in from PokeDrafter.');
	const form = await request.formData();
	const parsed = OAuthSchema.safeParse(Object.fromEntries(form));
	if (!parsed.success) error(400, 'Choose Google or Discord to continue.');

	const { provider, intent } = parsed.data;
	const invite = inviteFrom(url);
	const claims = await locals.getClaims();
	const userId = claims?.sub ?? '';
	if (intent === 'link' && !claims) redirect(303, '/auth/signin?oauth=expired');
	if (intent === 'signin' && claims) redirect(303, afterAuth(url));

	const callback = new URL(cookiePath, url.origin);
	const credentials = {
		provider,
		options: { redirectTo: callback.href, skipBrowserRedirect: true }
	};
	const { data, error: failure } =
		intent === 'link'
			? await locals.supabase.auth.linkIdentity(credentials)
			: await locals.supabase.auth.signInWithOAuth(credentials);

	if (failure || !data.url) {
		console.error('Starting OAuth failed', provider, failure?.code);
		const destination = intent === 'link' ? '/account' : '/auth/signin';
		redirect(303, `${destination}?oauth=unavailable${invite ? `&invite=${invite}` : ''}`);
	}

	cookies.set(
		cookieName,
		new URLSearchParams({
			provider,
			intent,
			invite: invite ?? '',
			userId: intent === 'link' ? userId : ''
		}).toString(),
		{
			path: cookiePath,
			httpOnly: true,
			sameSite: 'lax',
			secure: url.protocol === 'https:',
			maxAge: 600
		}
	);
	redirect(303, data.url);
};

export const GET: RequestHandler = async ({ url, cookies, locals }) => {
	const pending = PendingOAuth.safeParse(
		Object.fromEntries(new URLSearchParams(cookies.get(cookieName) ?? ''))
	);
	cookies.delete(cookieName, { path: cookiePath });
	if (!pending.success) redirect(303, '/auth/signin?oauth=expired');

	const { intent, provider, invite, userId } = pending.data;
	const claims = await locals.getClaims();
	const destination = intent === 'link' && claims ? '/account' : '/auth/signin';
	const returnTo = (reason: string): never =>
		redirect(303, `${destination}?oauth=${reason}${invite ? `&invite=${invite}` : ''}`);

	if (intent === 'link' && claims?.sub !== userId) returnTo('expired');
	if (url.searchParams.has('error')) {
		if (url.searchParams.get('error') === 'access_denied') returnTo('cancelled');
		console.error('OAuth provider callback failed', provider);
		returnTo('failed');
	}
	const code = url.searchParams.get('code');
	if (!code) return returnTo('expired');
	const { data, error: failure } = await locals.supabase.auth.exchangeCodeForSession(code);
	if (failure || !data.user) {
		console.error('Completing OAuth failed', provider, failure?.code);
		return returnTo('expired');
	}
	if (intent === 'link' && data.user.id !== userId) {
		console.error('OAuth identity did not match the linking trainer', provider);
		const { error: signOutError } = await locals.supabase.auth.signOut();
		if (signOutError) error(500, 'Could not finish sign-in safely. Please sign out and try again.');
		redirect(303, '/auth/signin?oauth=failed');
	}
	if (intent === 'link') redirect(303, '/account?oauth=linked');
	redirect(303, invite ? `/join/${invite}` : '/series');
};
