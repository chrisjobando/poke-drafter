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

function fixture(scope: 'lobby' | 'draft' = 'lobby') {
	const network = { onLine: true };
	const events = new EventTarget();
	const client = createClient<Database>('https://example.invalid', 'test', {
		auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
	});
	const channel = client.channel('test');
	vi.spyOn(client, 'channel').mockReturnValue(channel);
	vi.spyOn(client, 'removeChannel').mockResolvedValue('ok');
	const on = vi.spyOn(channel, 'on');
	const subscribe = vi.spyOn(channel, 'subscribe').mockReturnValue(channel);
	vi.stubGlobal('navigator', network);
	vi.stubGlobal('window', events);
	const connection = vi.fn();
	const knownRevision = vi.fn();
	const updated = vi.fn();
	const board = { revision: 1 };
	const { stop, refreshTo } = watchSeries(
		client,
		'sample',
		scope,
		() => board.revision,
		connection,
		updated,
		knownRevision
	);
	const notify = (revision: number) => on.mock.calls[0][2]({ new: { id: 'sample', revision } });
	const status = subscribe.mock.calls[0][0]!;
	return {
		network,
		events,
		connection,
		status,
		stop,
		board,
		refreshTo,
		notify,
		knownRevision,
		updated
	};
}

it('exposes newer known revisions before presenting a superseded reconnect snapshot', async () => {
	const { board, notify, refreshTo, knownRevision, updated, connection, stop } = fixture('draft');
	const intermediate = Promise.withResolvers<void>();
	const current = Promise.withResolvers<void>();
	vi.mocked(invalidate)
		.mockReturnValueOnce(intermediate.promise)
		.mockReturnValueOnce(current.promise);
	notify(5);
	expect(knownRevision).toHaveBeenLastCalledWith('sample', 5);
	notify(6);
	expect(knownRevision).toHaveBeenLastCalledWith('sample', 6);
	board.revision = 5;
	intermediate.resolve();
	await intermediate.promise;
	expect(updated).not.toHaveBeenCalled();
	expect(connection).not.toHaveBeenCalledWith(false);
	board.revision = 6;
	current.resolve();
	await refreshTo(6);
	expect(updated).toHaveBeenCalledOnce();
	stop();
});

it.each(['action', 'socket'])('shares a draft read when the %s arrives first', async (first) => {
	const { board, refreshTo, notify, stop } = fixture('draft');
	const read = Promise.withResolvers<void>();
	vi.mocked(invalidate).mockReturnValueOnce(read.promise);
	if (first === 'socket') notify(2);
	const committed = refreshTo(2);
	if (first === 'action') notify(2);
	notify(3);
	notify(4);
	board.revision = 4;
	read.resolve();
	await committed;
	notify(3);
	await refreshTo(2);
	expect(invalidate).toHaveBeenCalledExactlyOnceWith('series:sample');
	stop();
});

it('catches up a stale read and handles a later commit without a socket event', async () => {
	const { board, refreshTo, notify, stop } = fixture('draft');
	vi.mocked(invalidate)
		.mockImplementationOnce(async () => {
			board.revision = 2;
		})
		.mockImplementationOnce(async () => {
			board.revision = 3;
		})
		.mockImplementationOnce(async () => {
			board.revision = 4;
		});
	notify(2);
	await refreshTo(3);
	expect(board.revision).toBe(3);
	await refreshTo(4);
	expect(board.revision).toBe(4);
	expect(invalidate).toHaveBeenCalledTimes(3);
	stop();
});

it('does not spin or report a stale draft as current', async () => {
	const { status, connection, refreshTo, stop } = fixture('draft');
	status(REALTIME_SUBSCRIBE_STATES.SUBSCRIBED);
	await refreshTo(2);
	expect(invalidate).toHaveBeenCalledTimes(2);
	expect(connection).toHaveBeenLastCalledWith(true);
	stop();
});

it('waits for the subscription catch-up read before ending a reconnect', async () => {
	const { events, status, connection, stop } = fixture('draft');
	const reconnect = Promise.withResolvers<void>();
	const catchUp = Promise.withResolvers<void>();
	vi.mocked(invalidate).mockReturnValueOnce(reconnect.promise).mockReturnValueOnce(catchUp.promise);
	events.dispatchEvent(new Event('offline'));
	events.dispatchEvent(new Event('online'));
	status(REALTIME_SUBSCRIBE_STATES.SUBSCRIBED);
	reconnect.resolve();
	await reconnect.promise;
	expect(connection).toHaveBeenLastCalledWith(true);
	catchUp.resolve();
	await catchUp.promise;
	expect(connection).toHaveBeenLastCalledWith(false);
	stop();
});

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
