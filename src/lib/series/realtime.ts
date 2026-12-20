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
	updated?: () => void
) {
	let stopped = false;
	let refreshing = false;
	let queued = false;
	let subscribed = false;
	function offline() {
		connection(true);
	}
	async function refresh() {
		if (stopped) return;
		if (!navigator.onLine) return offline();
		if (refreshing) {
			queued = true;
			return;
		}
		refreshing = true;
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
				if (!stopped) {
					connection(!subscribed || !navigator.onLine);
					updated?.();
				}
			} while (queued && !stopped);
		} finally {
			refreshing = false;
		}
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
				if (row.revision > revision(row.id)) void refresh();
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
	return () => {
		stopped = true;
		window.removeEventListener('offline', offline);
		window.removeEventListener('online', refresh);
		window.removeEventListener('focus', refresh);
		void client.removeChannel(channel);
	};
}
