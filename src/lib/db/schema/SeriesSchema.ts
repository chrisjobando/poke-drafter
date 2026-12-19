import { z } from 'zod';

export const SeriesSchema = z.object({
	name: z.string().trim().min(1, 'Enter a series name.').max(64, 'Use up to 64 characters.')
});

export const InviteCode = z.string().regex(/^[0-9a-f]{64}$/);

export function inviteFrom(url: URL) {
	const parsed = InviteCode.safeParse(url.searchParams.get('invite'));
	return parsed.success ? parsed.data : null;
}

export function afterAuth(url: URL, fallback = '/') {
	const invite = inviteFrom(url);
	return invite ? `/join/${invite}` : fallback;
}
