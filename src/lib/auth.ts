export const oauthProviders = [
	{ id: 'google', name: 'Google' },
	{ id: 'discord', name: 'Discord' }
] as const;

export function oauthNotice(url: URL) {
	switch (url.searchParams.get('oauth')) {
		case 'cancelled':
			return { success: false, message: 'Sign-in was cancelled. Try again or use email.' };
		case 'expired':
			return {
				success: false,
				message: 'This sign-in attempt expired. Start again in this browser.'
			};
		case 'unavailable':
			return {
				success: false,
				message: 'That sign-in method is unavailable right now. Try again or use email.'
			};
		case 'failed':
			return {
				success: false,
				message: 'Could not complete the connection. Try again; your trainer has not changed.'
			};
		case 'linked':
			return { success: true, message: 'Sign-in method connected.' };
		default:
			return null;
	}
}
