import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';

const config = vi.hoisted(() => ({
	dev: false,
	building: false,
	PUBLIC_LOCAL_PREVIEW: false,
	PUBLIC_SENTRY_DSN: 'https://fixture@o0.ingest.us.sentry.io/100',
	PUBLIC_SUPABASE_URL: 'https://example.test',
	PUBLIC_SUPABASE_ANON_KEY: 'fixture'
}));
const waitUntil = vi.hoisted(() => vi.fn<(report: Promise<void>) => void>());
const navigation = {
	params: { code: 'private-invite' },
	route: { id: '/(app)/join/[code]' },
	url: new URL('https://example.test/join/private-invite?token=private-token#private-fragment')
} as const;
const send = vi.fn<typeof fetch>();

vi.mock('$app/env', () => config);
vi.mock('$app/env/public', () => config);
vi.mock('$app/state', () => ({ page: navigation }));
vi.mock('@vercel/functions', () => ({ waitUntil }));

beforeEach(() => {
	vi.resetModules();
	Object.assign(config, {
		dev: false,
		building: false,
		PUBLIC_LOCAL_PREVIEW: false,
		PUBLIC_SENTRY_DSN: 'https://fixture@o0.ingest.us.sentry.io/100'
	});
	send.mockReset().mockResolvedValue(Response.json({}));
	waitUntil.mockClear();
	vi.stubGlobal('fetch', send);
	vi.stubGlobal('window', new EventTarget());
});

afterEach(() => {
	vi.doUnmock('#lib/sentry.ts');
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

function request() {
	return {
		...navigation,
		request: new Request(navigation.url, {
			body: new URLSearchParams({ email: 'ada@example.test', password: 'private-form' }),
			headers: { authorization: 'Bearer private-token', cookie: 'session=private-cookie' },
			method: 'POST'
		})
	} as RequestEvent;
}

function envelope(index: number) {
	const [url, options] = send.mock.calls[index];
	const endpoint = new URL(String(url));
	expect(endpoint.origin + endpoint.pathname).toBe(
		'https://o0.ingest.us.sentry.io/api/100/envelope/'
	);
	expect(Object.fromEntries(endpoint.searchParams)).toEqual({
		sentry_key: 'fixture',
		sentry_version: '7'
	});
	expect(options).toMatchObject({
		credentials: 'omit',
		keepalive: true,
		method: 'POST',
		redirect: 'error',
		referrerPolicy: 'no-referrer',
		signal: expect.any(AbortSignal)
	});
	expect(options?.headers).toBeUndefined();
	const lines = String(options?.body).split('\n');
	expect(lines).toHaveLength(3);
	const [header, item, event] = lines.map((line) => JSON.parse(line));
	expect(header).toEqual({ event_id: event.event_id, sent_at: expect.any(String) });
	expect(item).toEqual({ type: 'event' });
	return event;
}

it('reports unexpected hook errors with only safe fields and keeps the current recovery responses', async () => {
	using log = vi.spyOn(console, 'error').mockImplementation(() => {});
	const client = await import('../hooks.client.ts');
	const server = await import('../hooks.server.ts');
	await client.init();
	const error = Object.assign(new TypeError('ada@example.test', { cause: 'private-form' }), {
		name: 'Bearer private-token',
		stack: `at ${navigation.url}`,
		extra: { body: 'private-form' }
	});
	expect(await client.handleError({ kind: 'unknown', error, event: navigation })).toEqual({
		message: 'Could not open this page.'
	});
	const response = await server.handleError({ kind: 'unknown', error, event: request() });
	expect(response).toEqual({
		message: 'Could not complete your request.',
		referenceId: expect.any(String)
	});
	expect(waitUntil).toHaveBeenCalledOnce();
	await waitUntil.mock.calls[0][0];
	expect(send).toHaveBeenCalledTimes(2);
	for (const [index, runtime] of ['client', 'server'].entries()) {
		expect(envelope(index)).toEqual({
			event_id: expect.stringMatching(/^[a-f0-9]{32}$/),
			timestamp: expect.any(Number),
			level: 'error',
			platform: runtime === 'server' ? 'node' : 'javascript',
			exception: {
				values: [{ type: 'TypeError', value: `Unexpected ${runtime} error on /(app)/join/[code]` }]
			},
			fingerprint: [runtime, '/(app)/join/[code]', 'TypeError'],
			tags: { route: '/(app)/join/[code]', runtime, source: runtime }
		});
	}
	expect(log).toHaveBeenCalledTimes(2);
	expect(JSON.parse(log.mock.calls[0][0])).toEqual({
		event: 'navigation_error',
		route: navigation.route.id
	});
	expect(JSON.parse(log.mock.calls[1][0])).toMatchObject({
		event: 'request_error',
		referenceId: response?.referenceId
	});
	expect(JSON.stringify(send.mock.calls)).not.toMatch(
		/private-|ada@example|Bearer|cookie|password/
	);
});

it('reports uncaught browser exceptions and rejections without their private details', async () => {
	const { init } = await import('../hooks.client.ts');
	await init();
	window.dispatchEvent(new Event('error'));
	window.dispatchEvent(Object.assign(new Event('error'), { error: new Error('private-invite') }));
	window.dispatchEvent(
		Object.assign(new Event('unhandledrejection'), { reason: { email: 'ada@example.test' } })
	);
	expect(send).toHaveBeenCalledTimes(2);
	expect(envelope(0).tags.source).toBe('window.error');
	expect(envelope(1).tags.source).toBe('window.unhandledrejection');
	expect(JSON.stringify(send.mock.calls)).not.toMatch(/private-|ada@example/);
});

it('does not send expected app, framework or validation failures', async () => {
	using log = vi.spyOn(console, 'error').mockImplementation(() => {});
	const client = await import('../hooks.client.ts');
	const server = await import('../hooks.server.ts');
	for (const kind of ['app', 'framework'] as const) {
		const error = { status: 404, message: 'private-form' };
		await client.handleError({ kind, error, event: navigation });
		await server.handleError({ kind, error, event: request() });
	}
	await server.handleError({
		kind: 'validation',
		error: { status: 400, message: 'private-form' },
		event: request(),
		issues: []
	});
	await server.handleError({
		kind: 'app',
		error: { status: 500, message: 'Could not load the lobby.' },
		event: request()
	});
	expect(log).toHaveBeenCalledOnce();
	expect(send).not.toHaveBeenCalled();
	expect(waitUntil).not.toHaveBeenCalled();
});

it.each([
	{ dev: true },
	{ building: true },
	{ PUBLIC_LOCAL_PREVIEW: true },
	{ PUBLIC_SENTRY_DSN: '' },
	{ PUBLIC_SENTRY_DSN: 'https://fixture:private-secret@o0.ingest.us.sentry.io/100' },
	{ PUBLIC_SENTRY_DSN: 'https://fixture@example.test/100' }
])('stays offline for disabled or invalid configuration: %j', async (disabled) => {
	using log = vi.spyOn(console, 'error').mockImplementation(() => {});
	Object.assign(config, disabled);
	const client = await import('../hooks.client.ts');
	const server = await import('../hooks.server.ts');
	await client.init();
	await client.handleError({ kind: 'unknown', error: new Error(), event: navigation });
	await server.handleError({ kind: 'unknown', error: new Error(), event: request() });
	window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: 'private-form' }));
	expect(send).not.toHaveBeenCalled();
	expect(waitUntil).not.toHaveBeenCalled();
	expect(JSON.stringify(log.mock.calls)).not.toContain('private-');
});

it('contains failed uploads and never exposes transport details or changes recovery', async () => {
	using log = vi.spyOn(console, 'error').mockImplementation(() => {});
	using warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	send.mockRejectedValueOnce(new Error('private-network-details'));
	const { handleError } = await import('../hooks.server.ts');
	expect(await handleError({ kind: 'unknown', error: new Error(), event: request() })).toEqual({
		message: 'Could not complete your request.',
		referenceId: expect.any(String)
	});
	await expect(waitUntil.mock.calls[0][0]).resolves.toBeUndefined();
	expect(warn).toHaveBeenCalled();
	expect(log).toHaveBeenCalledOnce();
	expect(JSON.stringify(warn.mock.calls)).not.toContain('private-');
	expect(send).toHaveBeenCalledOnce();
});

it('does not prevent client startup when the optional reporter cannot load', async () => {
	using warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	vi.doMock('#lib/sentry.ts', () => {
		throw new Error('private-import-details');
	});
	const { init } = await import('../hooks.client.ts');
	await expect(init()).resolves.toBeUndefined();
	expect(warn.mock.calls).toEqual([['Could not initialize Sentry error reporting.']]);
	expect(send).not.toHaveBeenCalled();
});

it('honors Sentry rate limits instead of repeatedly uploading dropped events', async () => {
	using warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	send.mockResolvedValue(new Response(null, { status: 429, headers: { 'retry-after': '60' } }));
	const { reportError } = await import('./sentry.ts');
	await reportError?.('client', new Error(), null);
	await reportError?.('client', new Error(), null);
	expect(send).toHaveBeenCalledOnce();
	expect(warn).toHaveBeenCalled();
});
