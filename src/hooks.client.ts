import type { HandleClientError } from '@sveltejs/kit/hooks';

export const handleError: HandleClientError = ({ kind, event }) => {
	if (kind !== 'unknown') return;

	console.error(JSON.stringify({ event: 'navigation_error', route: event.route.id }));
	return { message: 'Could not open this page.' };
};
