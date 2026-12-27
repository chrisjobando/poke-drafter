<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, Link, Notice } from '@chrisjobando/obando-ui/svelte';
	import { FormMessage } from '#lib/components/forms/index.ts';
	import { unconfirmed } from '#lib/components/forms/unconfirmed.ts';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	let joining = $state(false);
</script>

<svelte:head>
	<title>Series invitation | PokeDrafter</title>
	<meta name="referrer" content="strict-origin" />
</svelte:head>

<section class="ob-surface auth-panel m-auto">
	<div class="summit" aria-hidden="true"></div>
	<form
		method="POST"
		class="auth-form"
		use:enhance={({ cancel }) => {
			if (joining) return cancel();
			joining = true;
			return async ({ result, update }) => {
				try {
					if (result.type === 'error') {
						await unconfirmed('Could not confirm you joined. Check My series before trying again.');
						return;
					}
					await update();
				} finally {
					joining = false;
				}
			};
		}}
	>
		{#if data.name}
			<p>Private series invitation</p>
			<h1 class="wrap-anywhere">{data.name}</h1>
			<p>
				Join as <strong class="wrap-anywhere">{data.trainerName}</strong>. Only members can see the
				roster and results.
			</p>
			<p class="text-sm">
				Draft {TEAM_SIZE} Pokémon per gym. The order reverses each round, and picked species stay taken
				for the whole series.
			</p>
			<FormMessage {form} />
			<Button type="submit" busy={joining}>{joining ? 'Joining…' : 'Join series'}</Button>
		{:else}
			<h1>Invite unavailable</h1>
			<Notice kind="error">{data.unavailable}</Notice>
		{/if}
		<Link
			class="ob-button justify-self-center no-underline"
			data-variant="secondary"
			href={resolve('/(app)/series')}
			data-sveltekit-preload-data="tap"
		>
			<svg
				class="size-4 shrink-0"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="M19 12H5m6-6-6 6 6 6" />
			</svg>
			<span>{data.name ? 'Not now' : 'Back to My series'}</span>
		</Link>
	</form>
</section>
