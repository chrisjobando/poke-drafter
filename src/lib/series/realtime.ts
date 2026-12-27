import { invalidate } from '$app/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/db/types.ts';

let subscription = 0;

export function watchSeries(
	client: SupabaseClient<Database>,
	id: string,
	scope: 'list' | 'lobby' | 'draft' | { gymId: string },
	revision: (seriesId: string) => number,
	connection: (offline: boolean) => void,
	updated?: () => void,
	knownRevision?: (seriesId: string, revision: number) => void
) {
	let stopped = false;
	let refreshing: Promise<void> | undefined;
	let queued = false;
	let target = 0;
	let subscribed = false;
	function offline() {
		connection(true);
	}
	async function read() {
		let retried = 0;
		try {
			do {
				queued = false;
				try {
					await invalidate(`series:${id}`);
				} catch (error) {
					console.error('Refreshing series failed', error);
					if (!stopped) offline();
					return;
				}
				if (stopped) return;
				// A snapshot may already include events that arrived while it was loading.
				const behind = target > 0 && revision(id) < target;
				if (behind && target !== retried) {
					retried = target;
					queued = true;
				}
				// Don't finish a reconnect against an intermediate snapshot.
				if (queued) continue;
				connection(!subscribed || !navigator.onLine || behind);
				updated?.();
			} while (queued && !stopped && navigator.onLine);
		} finally {
			refreshing = undefined;
		}
	}

	function refresh() {
		if (stopped) return;
		if (!navigator.onLine) return offline();
		if (refreshing) queued = true;
		else refreshing = read();
	}

	async function refreshTo(revisionNumber: number) {
		if (stopped) return;
		knownRevision?.(id, revisionNumber);
		if (revision(id) >= revisionNumber) return;
		target = Math.max(target, revisionNumber);
		if (!refreshing) refresh();
		await refreshing;
	}

	// Supabase reuses topics, and the previous page's unsubscribe may still be pending.
	const channel = client.channel(`series:${id}:${++subscription}`);
	if (typeof scope === 'string') {
		channel.on(
			'postgres_changes',
			{
				event: 'UPDATE',
				schema: 'public',
				table: 'series',
				...(scope === 'list' ? {} : { filter: `id=eq.${id}` })
			},
			({ new: row }) => {
				if (stopped) return;
				if (scope === 'draft') void refreshTo(row.revision);
				else {
					knownRevision?.(row.id, row.revision);
					if (row.revision > revision(row.id)) refresh();
				}
			}
		);
	}
	if (scope === 'lobby' || typeof scope === 'object') {
		channel.on(
			'postgres_changes',
			{
				event: '*',
				schema: 'public',
				table: 'series_gym_results',
				filter: scope === 'lobby' ? `series_id=eq.${id}` : `gym_id=eq.${scope.gymId}`
			},
			() => void refresh()
		);
	}
	channel.subscribe((status) => {
		if (stopped) return;
		subscribed = status === 'SUBSCRIBED';
		if (subscribed) void refresh();
		else offline();
	});
	if (!navigator.onLine) offline();
	window.addEventListener('offline', offline);
	window.addEventListener('online', refresh);
	// Removed members can no longer receive their former series' RLS-scoped updates.
	if (scope === 'list' || scope === 'lobby') window.addEventListener('focus', refresh);
	function stop() {
		stopped = true;
		window.removeEventListener('offline', offline);
		window.removeEventListener('online', refresh);
		window.removeEventListener('focus', refresh);
		void client.removeChannel(channel);
	}
	return { stop, refreshTo };
}
