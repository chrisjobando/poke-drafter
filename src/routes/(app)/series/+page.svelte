<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Accordion, Button, LinkCard, Notice, TextField } from '@chrisjobando/obando-ui/svelte';
	import { tick, untrack } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { FormMessage, RefreshSeries } from '#lib/components/forms/index.ts';
	import { unconfirmed } from '#lib/components/forms/unconfirmed.ts';
	import { TurnSound } from '#lib/components/draft/index.ts';
	import { turnCue } from '#lib/components/draft/turnCue.svelte.ts';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import { watchSeries } from '#lib/series/realtime.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	let pending = $state<'create' | 'invite'>();
	let hostOpen = $state(untrack(() => (form && 'name' in form ? 'host' : undefined)));
	let joinOpen = $state(untrack(() => (form && 'inviteError' in form ? 'join' : undefined)));
	const firstVisit = $derived(data.series.length === 0);
	const client = $derived(data.supabase);
	const groups = $derived(
		data.series
			.filter((group) => !group.archived)
			.sort((a, b) => Number(b.myTurn) - Number(a.myTurn))
	);
	const archived = $derived(data.series.filter((group) => group.archived));
	const turns = $derived(
		groups.filter((group) => group.myTurn).map((group) => `${group.id}:${group.turnNumber}`)
	);
	let offline = $state(false);
	const knownRevisions = new SvelteMap<string, number>();
	const current = $derived(
		!offline && data.series.every((group) => group.revision >= (knownRevisions.get(group.id) ?? 0))
	);
	$effect(
		() =>
			watchSeries(
				client,
				'list',
				'list',
				(id) => data.series.find((group) => group.id === id)?.revision ?? 0,
				(value) => (offline = value),
				undefined,
				(id, revision) => knownRevisions.set(id, Math.max(knownRevisions.get(id) ?? 0, revision))
			).stop
	);
	const submit: SubmitFunction = ({ action, cancel, formElement }) => {
		if (pending) return cancel();
		const submittedAction = action.searchParams.has('/invite') ? 'invite' : 'create';
		pending = submittedAction;
		return async ({ result, update }) => {
			try {
				if (result.type === 'error') {
					await unconfirmed(
						submittedAction === 'invite'
							? 'Could not check the invitation. Reconnect and try again.'
							: 'Could not confirm creation. Check My series before trying again.'
					);
					return;
				}
				await update();
				if (result.type === 'failure') {
					if (submittedAction === 'invite') joinOpen = 'join';
					else hostOpen = 'host';
					await tick();
					formElement.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
				}
			} finally {
				pending = undefined;
			}
		};
	};
</script>

<svelte:head>
	<title>{turns.length ? 'Your turn · ' : ''}My series | PokeDrafter</title>
</svelte:head>

{#snippet groupLink(series: PageProps['data']['series'][number])}
	<LinkCard
		class={[
			'text-ink no-underline',
			series.myTurn ? 'border-focus bg-accent/10' : 'border-line/40'
		]}
		href={resolve('/(app)/series/[seriesId]', { seriesId: series.id })}
		{@attach turnCue(() =>
			offline ? undefined : series.myTurn ? `${series.id}:${series.turnNumber}` : null
		)}
	>
		<span class="grid gap-1">
			<span class="ob-cluster justify-between">
				<strong class="min-w-0 font-heading text-lg wrap-anywhere">{series.name}</strong>
				{#if series.myTurn}
					<strong
						data-turn-label
						class="rounded-md bg-accent px-2 py-1 text-sm text-[var(--ob-on-accent)]"
					>
						Your turn
					</strong>
				{/if}
			</span>
			<span class="text-sm font-normal text-muted">
				{series.paused
					? 'Paused'
					: series.status === 'lobby'
						? 'Lobby'
						: series.status === 'complete'
							? 'Complete'
							: 'In progress'} · {series.isHost ? 'Hosting' : 'Joined'} · {series.count}
				{series.count === 1 ? 'trainer' : 'trainers'}
			</span>
		</span>
	</LinkCard>
{/snippet}

{#snippet host()}
	<form method="POST" action="?/create" class="ob-stack" use:enhance={submit}>
		<p class="text-muted">You’ll play too. Share your link and start when another trainer joins.</p>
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
{/snippet}

{#snippet join()}
	<form method="POST" action="?/invite" class="ob-stack" use:enhance={submit}>
		<p class="text-muted">Paste your host’s invitation to see the series name before you join.</p>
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
{/snippet}

<div class="grid gap-6">
	<div class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-6">
		<h1 class="ob-title">My series</h1>
		<p class="draft-status rounded-md py-1 pr-2">
			{firstVisit ? 'Start a private series or join your group.' : 'Private groups · Invite only'}
		</p>
	</div>
	{#if offline}
		<Notice kind="info">
			Live updates are unavailable. <RefreshSeries id="list" label="Refresh series" />
		</Notice>
	{/if}
	{#if form?.message && !pending}<FormMessage {form} />{/if}
	<p class="sr-only" role="status">
		{turns.length
			? `Your turn in ${turns.length} ${turns.length === 1 ? 'series' : 'groups'}.`
			: ''}
	</p>
	<div
		class={[
			'grid gap-6',
			firstVisit
				? '@min-[48rem]/app:grid-cols-2'
				: 'items-start @min-[48rem]/app:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]'
		]}
	>
		{#if firstVisit}
			<section class="ob-surface ob-stack">
				<h2>Host a series</h2>
				{@render host()}
			</section>
			<section class="ob-surface ob-stack">
				<h2>Join a series</h2>
				{@render join()}
			</section>
		{:else}
			<section class="ob-surface ob-stack relative z-10">
				<div class="ob-cluster justify-between">
					<h2>Your groups</h2>
					<TurnSound {turns} {current} />
				</div>
				{#each groups as series (series.id)}
					{@render groupLink(series)}
				{:else}
					<p class="text-muted">All your series are archived.</p>
				{/each}
				{#if archived.length}
					{#snippet archivedGroups()}
						<div class="grid gap-3">
							{#each archived as series (series.id)}{@render groupLink(series)}{/each}
						</div>
					{/snippet}
					<Accordion
						items={[
							{ id: 'archived', label: `Archived (${archived.length})`, content: archivedGroups }
						]}
					/>
				{/if}
			</section>
			<div class="ob-surface min-w-0">
				<Accordion
					items={[{ id: 'host', label: 'Host a series', content: host }]}
					bind:open={hostOpen}
				/>
				<Accordion
					items={[{ id: 'join', label: 'Join a series', content: join }]}
					bind:open={joinOpen}
				/>
			</div>
		{/if}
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
