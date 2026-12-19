<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, TextField } from '@chrisjobando/obando-ui/svelte';
	import { FormMessage } from '#lib/components/forms/index.ts';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	let pending = $state<'create' | 'invite'>();
	const firstVisit = $derived(data.series.length === 0);
	const submit: SubmitFunction = ({ action, cancel }) => {
		if (pending) return cancel();
		pending = action.searchParams.has('/invite') ? 'invite' : 'create';
		return async ({ update }) => {
			try {
				await update();
			} finally {
				pending = undefined;
			}
		};
	};
</script>

<svelte:head><title>My series | PokeDrafter</title></svelte:head>

<div class="grid gap-6">
	<div class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-6">
		<h1 class="ob-title">My series</h1>
		<p class="draft-status rounded-md py-1 pr-2">
			{firstVisit ? 'Start a private series or join your group.' : 'Private groups · Invite only'}
		</p>
	</div>
	<div
		class={[
			'grid gap-6',
			firstVisit
				? '@min-[48rem]/app:grid-cols-2'
				: 'items-start @min-[48rem]/app:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]'
		]}
	>
		{#if !firstVisit}
			<section class="ob-surface ob-stack">
				<h2>Your groups</h2>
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
				{/each}
			</section>
		{/if}
		<div class={firstVisit ? 'contents' : 'grid min-w-0 gap-6'}>
			<form method="POST" action="?/create" class="ob-surface ob-stack" use:enhance={submit}>
				<h2>Host a series</h2>
				<p class="text-muted">
					You’ll play too. Share your link and start when another trainer joins.
				</p>
				<FormMessage {form} />
				<TextField
					name="name"
					label="Series name"
					required
					maxlength={64}
					placeholder="Summit Circuit"
					value={form && 'name' in form ? form.name : undefined}
					error={form && 'errors' in form ? form.errors?.name : undefined}
				/>
				<Button type="submit" busy={pending === 'create'} disabled={!!pending}>
					{pending === 'create' ? 'Creating…' : 'Create series'}
				</Button>
			</form>
			<form method="POST" action="?/invite" class="ob-surface ob-stack" use:enhance={submit}>
				<h2>Join a series</h2>
				<p class="text-muted">
					Paste your host’s invitation to see the series name before you join.
				</p>
				<TextField
					label="Invite link or code"
					name="invite"
					autocomplete="off"
					spellcheck={false}
					maxlength={2048}
					required
					placeholder="Paste your invitation"
					error={form && 'inviteError' in form ? form.inviteError : undefined}
				/>
				<Button type="submit" variant="secondary" busy={pending === 'invite'} disabled={!!pending}>
					{pending === 'invite' ? 'Checking…' : 'Review invitation'}
				</Button>
			</form>
		</div>
	</div>
	{#if firstVisit}
		<section class="ob-surface ob-stack">
			<h2>How a series works</h2>
			<ol class="grid gap-5 @min-[48rem]/app:grid-cols-3">
				<li>
					<strong>1. Scout the gym</strong>
					<p class="mt-1 text-sm text-muted">
						Check the leader’s team and star favorites while the host sets up. The roster locks when
						the first draft starts.
					</p>
				</li>
				<li>
					<strong>2. Draft a team of {TEAM_SIZE}</strong>
					<p class="mt-1 text-sm text-muted">
						Take turns picking one Pokémon. The order reverses each round. Each species can be
						picked only once in the entire series.
					</p>
				</li>
				<li>
					<strong>3. Earn badges</strong>
					<p class="mt-1 text-sm text-muted">
						Play your battles outside the app. The host records results, and every win earns a
						badge. Draft a fresh team for the next gym.
					</p>
				</li>
			</ol>
		</section>
	{/if}
</div>
