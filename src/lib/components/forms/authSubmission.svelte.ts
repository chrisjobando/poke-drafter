import type { SubmitFunction } from '$app/forms';

export function createAuthSubmission({ reset = true } = {}) {
	let pending = $state(false);
	let failure = $state<{ success: false; message: string }>();

	const submit: SubmitFunction = ({ cancel }) => {
		if (pending) return cancel();
		pending = true;
		failure = undefined;
		return async ({ result, update }) => {
			try {
				if (result.type === 'error') {
					failure = {
						success: false,
						message: 'Could not confirm the request. Check your connection and try again.'
					};
					return;
				}
				await update({ reset });
			} finally {
				pending = false;
			}
		};
	};

	return {
		submit,
		get pending() {
			return pending;
		},
		get failure() {
			return failure;
		}
	};
}
