import { invalidate } from '$app/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/db/types.ts';

let subscription = 0;

export function watchSeries(
	client: SupabaseClient<Database>,
	id: string,
	scope: 'lobby' | 'draft' | { gymId: string },
	revision: () => number,
	connection: (offline: boolean) => void,
	updated?: () => void
) {
	let stopped = false;
	let refreshing = false;
	let queued = false;
	async function refresh() {
		if (stopped) return;
		if (refreshing) {
			queued = true;
			return;
		}
		refreshing = true;
		try {
			do {
				queued = false;
				await invalidate(`series:${id}`);
				if (!stopped) updated?.();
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
				filter: `id=eq.${id}`
			},
			({ new: row }) => {
				if (row.revision > revision()) void refresh();
			}
		);
	}
	if (scope !== 'draft') {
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
		connection(status !== 'SUBSCRIBED');
		if (status === 'SUBSCRIBED') void refresh();
	});
	return () => {
		stopped = true;
		void client.removeChannel(channel);
	};
}
