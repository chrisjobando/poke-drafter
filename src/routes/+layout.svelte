<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { navigating } from '$app/state';
	import { onMount } from 'svelte';
	import { AppShell } from '#lib/components/index.ts';

	const { data, children } = $props();
	const { supabase, claims, profile } = $derived(data);

	onMount(() => {
		const {
			data: { subscription }
		} = supabase.auth.onAuthStateChange((_event, session) => {
			if (session?.expires_at !== claims?.exp || session?.user.id !== claims?.sub) {
				invalidate('supabase:auth');
			}
		});

		return () => subscription.unsubscribe();
	});
</script>

<AppShell user={claims ? { email: claims.email, ...profile } : null}>
	{#if navigating.to}
		<div
			class="fixed inset-x-0 top-0 z-50 mx-auto w-fit rounded-b-lg bg-ink px-4 py-2 text-sm text-surface shadow"
			role="status"
		>
			Loading…
		</div>
	{/if}
	{@render children()}
</AppShell>
