import {
	createEventEnvelope,
	createTransport,
	getEnvelopeEndpointWithUrlEncodedAuth,
	makeDsn,
	uuid4
} from '@sentry/core';
import type { NavigationEvent } from '@sveltejs/kit';
import { building, dev } from '$app/env';
import { PUBLIC_LOCAL_PREVIEW, PUBLIC_SENTRY_DSN } from '$app/env/public';

type Source = 'client' | 'server' | 'window.error' | 'window.unhandledrejection';

function errorType(error: unknown) {
	if (error instanceof TypeError) return 'TypeError';
	if (error instanceof ReferenceError) return 'ReferenceError';
	if (error instanceof RangeError) return 'RangeError';
	if (error instanceof SyntaxError) return 'SyntaxError';
	if (error instanceof URIError) return 'URIError';
	return 'Error';
}

function createReporter(value: string) {
	// Validate before parsing: the SDK logs malformed DSNs verbatim.
	const dsn = /^https:\/\/[a-zA-Z0-9]+@o\d+\.ingest(?:\.[a-z0-9-]+)?\.sentry\.io\/\d+$/.test(value)
		? makeDsn(value)
		: undefined;
	if (!dsn) {
		console.error('Invalid PUBLIC_SENTRY_DSN. Error reporting is disabled.');
		return;
	}
	const url = getEnvelopeEndpointWithUrlEncodedAuth(dsn);
	const transport = createTransport(
		{ recordDroppedEvent: (reason) => console.warn('Sentry dropped an error report:', reason) },
		async ({ body }) => {
			if (typeof body !== 'string') throw new Error('Unexpected binary error report.');
			const response = await fetch(url, {
				body,
				credentials: 'omit',
				keepalive: true,
				method: 'POST',
				redirect: 'error',
				referrerPolicy: 'no-referrer',
				signal: AbortSignal.timeout(3000)
			});
			return {
				headers: {
					'retry-after': response.headers.get('retry-after'),
					'x-sentry-rate-limits': response.headers.get('x-sentry-rate-limits')
				},
				statusCode: response.status
			};
		}
	);

	return async (source: Source, error: unknown, routeId: NavigationEvent['route']['id']) => {
		try {
			// Never capture raw exceptions: names, stacks and causes can contain private input.
			const type = errorType(error);
			const route = routeId ?? 'unmatched';
			const runtime = source === 'server' ? 'server' : 'client';
			await transport.send(
				createEventEnvelope({
					event_id: uuid4(),
					timestamp: Date.now() / 1000,
					level: 'error',
					platform: runtime === 'server' ? 'node' : 'javascript',
					exception: { values: [{ type, value: `Unexpected ${runtime} error on ${route}` }] },
					fingerprint: [runtime, route, type],
					tags: { route, runtime, source }
				})
			);
		} catch {
			// Reporting must not replace the original failure or recursively report itself.
			console.warn('Could not send the Sentry error report.');
		}
	};
}

export const reportError =
	!dev && !building && !PUBLIC_LOCAL_PREVIEW && PUBLIC_SENTRY_DSN
		? createReporter(PUBLIC_SENTRY_DSN)
		: undefined;
