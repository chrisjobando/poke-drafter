import { applyAction } from '$app/forms';
import { fault } from '#lib/db/utils.ts';

// A lost response does not tell us whether the write committed. Keep the page and never replay it.
export function unconfirmed(message: string) {
	return applyAction({
		type: 'failure',
		status: 503,
		location: location.href,
		data: fault(message)
	});
}
