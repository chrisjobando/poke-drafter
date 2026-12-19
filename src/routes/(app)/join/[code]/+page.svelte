<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, Notice } from '@chrisjobando/obando-ui/svelte';
	import { FormMessage } from '#lib/components/forms/index.ts';

	const { data, form } = $props();
</script>

<svelte:head>
	<title>Series invitation | PokeDrafter</title>
	<meta name="referrer" content="strict-origin" />
</svelte:head>

<section class="ob-surface auth-panel m-auto">
	<div class="summit" aria-hidden="true"></div>
	<form method="POST" class="auth-form">
		{#if data.name}
			<p>Private series invitation</p>
			<h1>{data.name}</h1>
			<p>Joining adds your trainer name to the roster. Only members can see who’s playing.</p>
			<FormMessage {form} />
			<Button type="submit">Join series</Button>
		{:else}
			<h1>Invite unavailable</h1>
			<Notice kind="error">{data.unavailable}</Notice>
		{/if}
		<a href={resolve('/(app)/series')}>My series</a>
	</form>
</section>
