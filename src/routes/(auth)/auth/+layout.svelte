<script lang="ts">
	import { page } from '$app/state';
	const { children } = $props();
</script>

{#if page.route.id === '/(auth)/auth/create-profile'}
	{@render children()}
{:else}
	<div class="ob-surface auth-panel m-auto">
		<div class="summit" aria-hidden="true"></div>
		{@render children()}
	</div>
{/if}
