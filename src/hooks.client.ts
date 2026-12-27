import type { ClientInit, HandleClientError } from '@sveltejs/kit/hooks';
import { building, dev } from '$app/env';
import { PUBLIC_LOCAL_PREVIEW, PUBLIC_SENTRY_DSN } from '$app/env/public';
import type { reportError } from '#lib/sentry.ts';

let report: typeof reportError;

export const handleError: HandleClientError = ({ kind, error, event }) => {
	if (kind !== 'unknown') return;

	console.error(JSON.stringify({ event: 'navigation_error', route: event.route.id }));
	if (report) void report('client', error, event.route.id);
	return { message: 'Could not open this page.' };
};

export const init: ClientInit = async () => {
	if (dev || building || PUBLIC_LOCAL_PREVIEW || !PUBLIC_SENTRY_DSN) return;
	try {
		const { reportError } = await import('#lib/sentry.ts');
		if (!reportError) return;
		const { page } = await import('$app/state');
		report = reportError;
		window.addEventListener('error', (event) => {
			if (event.error != null) void reportError('window.error', event.error, page.route.id);
		});
		window.addEventListener('unhandledrejection', (event) => {
			void reportError('window.unhandledrejection', event.reason, page.route.id);
		});
	} catch {
		console.warn('Could not initialize Sentry error reporting.');
	}
};
