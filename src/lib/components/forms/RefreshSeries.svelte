<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { Button } from '@chrisjobando/obando-ui/svelte';

	interface Props {
		id: string;
		label?: string;
	}

	const { id, label = 'Refresh' }: Props = $props();
	let refreshing = $state(false);
	let message = $state('');
	async function refresh() {
		if (refreshing) return;
		if (!navigator.onLine) {
			message = 'Reconnect to refresh.';
			return;
		}
		refreshing = true;
		message = '';
		try {
			await invalidate(`series:${id}`);
		} catch (error) {
			console.error('Manual refresh failed', error);
			message = 'Could not refresh. Try again.';
		} finally {
			refreshing = false;
		}
	}
</script>

<svelte:window ononline={() => (message = '')} />
<Button variant="secondary" busy={refreshing} onclick={refresh}>
	{refreshing ? 'Refreshing…' : label}
</Button>
{#if message}<span class="text-sm" role="alert">{message}</span>{/if}
