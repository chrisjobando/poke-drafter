<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, TextField } from '@chrisjobando/obando-ui/svelte';
	import { FormMessage } from '#lib/components/forms/index.ts';

	const { data, form } = $props();
	let creating = $state(false);
</script>

<svelte:head><title>My series | PokeDrafter</title></svelte:head>

<nav class="mb-4 flex flex-wrap gap-5 text-sm" aria-label="Draft navigation">
	<a href={resolve('/(app)')}>Draft board</a>
	<strong aria-current="page">My series</strong>
</nav>
<div class="grid gap-6">
	<div class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-6">
		<h1 class="ob-title">My series</h1>
		<p class="draft-status rounded-md py-1 pr-2">Private groups · Invite only</p>
	</div>
	<div class="grid items-start gap-6 @min-[48rem]/app:grid-cols-[1.25fr_1fr]">
		<section class="ob-surface ob-stack">
			<h2>Your series</h2>
			{#each data.series as series (series.id)}
				<a
					class="grid gap-1 rounded-xl border border-line/40 p-4 text-ink no-underline hover:border-focus"
					href={resolve('/(app)/series/[seriesId]', { seriesId: series.id })}
				>
					<strong class="font-heading text-lg wrap-anywhere">{series.name}</strong>
					<span class="text-sm font-normal text-muted">
						{series.status === 'lobby'
							? 'Lobby'
							: series.status === 'complete'
								? 'Complete'
								: 'In progress'} · {series.isHost ? 'Hosting' : 'Joined'} · {series.count}
						{series.count === 1 ? 'trainer' : 'trainers'}
					</span>
				</a>
			{:else}
				<p class="text-muted">Create a series or open an invite link from another trainer.</p>
			{/each}
		</section>
		<form
			method="POST"
			class="ob-surface ob-stack"
			use:enhance={() => {
				creating = true;
				return async ({ update }) => {
					try {
						await update();
					} finally {
						creating = false;
					}
				};
			}}
		>
			<h2>New series</h2>
			<p class="text-muted">You’ll join as the host and play alongside your group.</p>
			<FormMessage {form} />
			<TextField
				name="name"
				label="Series name"
				required
				maxlength={64}
				placeholder="Summit Circuit"
				value={form?.name}
				error={form?.errors?.name}
			/>
			<Button type="submit" busy={creating}>{creating ? 'Creating…' : 'Create series'}</Button>
		</form>
	</div>
</div>
