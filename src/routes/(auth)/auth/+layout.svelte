<script lang="ts">
	import { Card } from 'flowbite-svelte';

	const { children } = $props();
</script>

<div class="flex h-screen w-screen items-center justify-center">
	<Card class="m-auto w-full max-w-lg p-4 sm:p-6">
		{@render children()}
	</Card>
</div>
