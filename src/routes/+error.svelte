<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Button, Link, Notice } from '@chrisjobando/obando-ui/svelte';

	const invite = $derived(page.url.searchParams.get('invite'));
</script>

<svelte:head>
	<title>{page.status === 404 ? 'Not found' : 'Page unavailable'} | PokeDrafter</title>
</svelte:head>

<div class="ob-surface ob-stack m-auto w-full max-w-md">
	<h1 class="ob-title">{page.status === 404 ? 'Page not found' : 'Page unavailable'}</h1>
	<Notice kind="error">
		{page.error?.message ?? 'Could not load this page.'}
		{#if page.error?.referenceId}
			<p class="mt-2 text-sm">Error reference: <code>{page.error.referenceId}</code></p>
		{/if}
	</Notice>
	{#if page.status >= 500}
		<p>
			Reload when you’re connected. If you made a change, check whether it saved before trying
			again.
		</p>
		<form
			method="GET"
			action={page.route.id === '/(auth)/auth/signout' ? resolve('/(app)/series') : undefined}
			data-sveltekit-reload
		>
			{#if invite}<input type="hidden" name="invite" value={invite} />{/if}
			<Button type="submit" class="w-full">Reload page</Button>
		</form>
	{:else if page.status === 404}
		<p>Check the link or open a series you belong to.</p>
	{/if}
	<Link href={resolve('/(app)/series')}>My series</Link>
</div>
