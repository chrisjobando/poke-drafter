import { invalidate } from '$app/navigation';
import { createClient, REALTIME_SUBSCRIBE_STATES } from '@supabase/supabase-js';
import { afterEach, expect, it, vi } from 'vitest';
import type { Database } from '#lib/db/types.ts';
import { watchSeries } from './realtime.ts';

vi.mock('$app/navigation', () => ({ invalidate: vi.fn() }));

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.mocked(invalidate).mockReset();
});

function fixture() {
	const network = { onLine: true };
	const events = new EventTarget();
	const client = createClient<Database>('https://example.invalid', 'test', {
		auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
	});
	const channel = client.channel('test');
	vi.spyOn(client, 'channel').mockReturnValue(channel);
	vi.spyOn(client, 'removeChannel').mockResolvedValue('ok');
	const subscribe = vi.spyOn(channel, 'subscribe').mockReturnValue(channel);
	vi.stubGlobal('navigator', network);
	vi.stubGlobal('window', events);
	const connection = vi.fn();
	const stop = watchSeries(client, 'sample', 'lobby', () => 1, connection);
	const status = subscribe.mock.calls[0][0]!;
	return { network, events, connection, status, stop };
}

it('keeps the saved board while offline, catches up on reconnect and stops on navigation', async () => {
	const { network, events, connection, status, stop } = fixture();
	network.onLine = false;
	events.dispatchEvent(new Event('offline'));
	status(REALTIME_SUBSCRIBE_STATES.SUBSCRIBED);
	events.dispatchEvent(new Event('focus'));
	expect(connection).toHaveBeenLastCalledWith(true);
	expect(invalidate).not.toHaveBeenCalled();

	network.onLine = true;
	events.dispatchEvent(new Event('online'));
	await Promise.resolve();
	expect(invalidate).toHaveBeenCalledWith('series:sample');
	expect(connection).toHaveBeenLastCalledWith(false);
	stop();
	events.dispatchEvent(new Event('online'));
	events.dispatchEvent(new Event('focus'));
	expect(invalidate).toHaveBeenCalledTimes(1);
});

it('does not report a live connection after a failed refresh until a new refresh succeeds', async () => {
	const { events, connection, status, stop } = fixture();
	vi.spyOn(console, 'error').mockImplementation(() => {});
	vi.mocked(invalidate).mockRejectedValueOnce(new Error('Disconnected'));
	status(REALTIME_SUBSCRIBE_STATES.SUBSCRIBED);
	await Promise.resolve();
	expect(connection).toHaveBeenLastCalledWith(true);
	events.dispatchEvent(new Event('focus'));
	await Promise.resolve();
	expect(connection).toHaveBeenLastCalledWith(false);
	stop();
});
