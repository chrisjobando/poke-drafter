<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { onMount } from 'svelte';
	// Styling
	import '../app.css';

	const { data, children } = $props();

	const { supabase, claims } = $derived(data);

	onMount(() => {
		const {
			data: { subscription }
		} = supabase.auth.onAuthStateChange((_event, _session) => {
			if (_session?.expires_at !== claims?.exp) {
				invalidate('supabase:auth');
			}
		});

		return () => subscription.unsubscribe();
	});
</script>

{@render children()}
