<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Button, Notice } from '@chrisjobando/obando-ui/svelte';
</script>

<svelte:head>
	<title>{page.status === 404 ? 'Not found' : 'Page unavailable'} | PokeDrafter</title>
</svelte:head>

<div class="ob-surface ob-stack m-auto w-full max-w-md">
	<h1 class="ob-title">{page.status === 404 ? 'Page not found' : 'Page unavailable'}</h1>
	<Notice kind="error">{page.error?.message ?? 'Could not load this page.'}</Notice>
	{#if page.status >= 500}
		<p>Check your connection, then reload to see the latest saved changes.</p>
		<Button onclick={() => window.location.replace(page.url.href)}>Reload page</Button>
	{:else if page.status === 404}
		<p>Check the link or open a series you belong to.</p>
	{/if}
	<a href={resolve('/(app)/series')}>My series</a>
</div>
