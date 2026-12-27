<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import {
		Accordion,
		Button,
		Link,
		LinkCard,
		Notice,
		Progress,
		TextField
	} from '@chrisjobando/obando-ui/svelte';
	import {
		FormMessage,
		GymSetup,
		RefreshSeries,
		SeriesManagement
	} from '#lib/components/forms/index.ts';
	import { unconfirmed } from '#lib/components/forms/unconfirmed.ts';
	import {
		GymBadge,
		GymPreview,
		PokedexDisplay,
		TrainerStandings,
		TurnSound
	} from '#lib/components/draft/index.ts';
	import { turnCue } from '#lib/components/draft/turnCue.svelte.ts';
	import { createFavorites } from '#lib/components/store/favorites.svelte.ts';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import { watchSeries } from '#lib/series/realtime.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	const lobby = $derived(data.lobby);
	const seriesId = $derived(lobby.id);
	const client = $derived(data.supabase);
	let disconnected = $state(false);
	let knownRevision = $state<{ id: string; revision: number }>();
	let copyResult = $state<{ link: string; failed: boolean }>();
	const feedback = $derived(copyResult?.link === lobby.inviteUrl ? copyResult : undefined);
	let replacing = $state(false);
	let ending = $state(false);
	let pending = $state<string>();
	const busy = $derived(!!pending);
	const live = $derived(lobby.gyms.find((gym) => !gym.completed_at));
	const myTurn = $derived(live?.current?.mine && !live.paused);
	const turn = $derived(myTurn && live?.current ? `${live.id}:${live.current.number}` : null);
	const alone = $derived(lobby.members.length < 2);
	const history = $derived(lobby.gyms.filter((gym) => gym.completed_at));
	const pendingResult = $derived.by(() => {
		if (!lobby.isHost) return;
		for (const gym of history) {
			const trainer = lobby.members.find(
				({ id }) => (gym.outcomes.get(id) ?? 'pending') === 'pending'
			);
			if (trainer) return { gym, trainer };
		}
	});
	const favorites = createFavorites(() => lobby.viewerId);

	async function copy(link: string) {
		try {
			await navigator.clipboard.writeText(link);
			copyResult = { link, failed: false };
		} catch {
			copyResult = { link, failed: true };
		}
	}

	const submit: SubmitFunction = ({ action, cancel }) => {
		if (busy) return cancel();
		pending = action.searchParams.has('/replace') ? 'replace' : 'finish';
		return async ({ result, update }) => {
			try {
				if (result.type === 'error') {
					await unconfirmed(
						'Could not confirm the change. Refresh the series before trying again.'
					);
					return;
				}
				await update();
				if (result.type === 'redirect' || result.status === 409) {
					replacing = false;
					ending = false;
					if (result.status === 409) await invalidate(`series:${seriesId}`);
				}
			} finally {
				pending = undefined;
			}
		};
	};

	$effect(
		() =>
			watchSeries(
				client,
				seriesId,
				'lobby',
				() => lobby.revision,
				(offline) => (disconnected = offline),
				undefined,
				(id, revision) => {
					knownRevision = {
						id,
						revision: Math.max(knownRevision?.id === id ? knownRevision.revision : 0, revision)
					};
				}
			).stop
	);
</script>

<svelte:head><title>{myTurn ? 'Your turn · ' : ''}{lobby.name} | PokeDrafter</title></svelte:head>

{#snippet resultLink(gym: PageProps['data']['lobby']['gyms'][number])}
	<Link
		class="flex items-center justify-between gap-3 border-t border-line/30 py-2 no-underline"
		href={resolve('/(app)/series/[seriesId]/gyms/[gymId]', { seriesId, gymId: gym.id })}
	>
		<span class="min-w-0 wrap-anywhere">
			<strong class="underline underline-offset-4">Gym {gym.position} · {gym.label}</strong>
			<span class="mt-1 block text-sm text-muted">
				{gym.myResult === 'win'
					? 'You won · Badge earned'
					: gym.myResult === 'loss'
						? 'You lost'
						: 'Your result is pending'}
			</span>
		</span>
		{#if gym.myResult === 'win'}
			<GymBadge position={gym.position} types={gym.gym_types} />
		{/if}
	</Link>
{/snippet}

{#snippet results()}
	<section class="ob-surface grid min-w-0 gap-3">
		<h2>Gym results</h2>
		{@render resultLink(history[0])}
		{#if pendingResult}
			{@const { gym, trainer } = pendingResult}
			<Link
				class="ob-button justify-self-start no-underline"
				data-variant="secondary"
				href={resolve(`/(app)/series/[seriesId]/gyms/[gymId]#result-${trainer.id}`, {
					seriesId,
					gymId: gym.id
				})}
			>
				<span class="min-w-0 wrap-anywhere">Next pending: {trainer.name} · Gym {gym.position}</span>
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
					<path d="M5 12h14m-6-6 6 6-6 6" />
				</svg>
			</Link>
		{/if}
		{#if history.length > 1}
			{#snippet earlierGyms()}
				<div class="grid">
					{#each history.slice(1) as gym (gym.id)}{@render resultLink(gym)}{/each}
				</div>
			{/snippet}
			<Accordion
				items={[
					{
						id: 'earlier-gyms',
						label: `Earlier gyms (${history.length - 1})`,
						content: earlierGyms
					}
				]}
			/>
		{/if}
	</section>
{/snippet}

<div class="grid gap-5">
	<div class="ob-cluster justify-between">
		<Link class="ob-button no-underline" data-variant="secondary" href={resolve('/(app)/series')}>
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
			<span>My series</span>
		</Link>
		<div class="ob-cluster">
			{#if lobby.status !== 'complete'}
				{#key seriesId}
					<TurnSound
						turns={turn ? [turn] : []}
						current={!disconnected &&
							lobby.revision >= (knownRevision?.id === seriesId ? knownRevision.revision : 0)}
					/>
				{/key}
			{/if}
			<RefreshSeries id={seriesId} />
		</div>
	</div>
	<div class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-6">
		<p class="draft-status rounded-md py-1 pr-2 text-sm font-semibold">
			Private series · {lobby.archived
				? 'Archived'
				: lobby.status === 'lobby'
					? 'Lobby'
					: lobby.status === 'complete'
						? 'Complete'
						: live
							? live.paused
								? 'Paused'
								: 'Drafting'
							: 'Between gyms'}
		</p>
		<h1 class="ob-title min-w-0 wrap-anywhere">{lobby.name}</h1>
		{#if lobby.gyms.length}
			<p class="draft-status rounded-md py-1 pr-2 text-sm font-medium tabular-nums">
				{#if history.length}
					{history.length} {history.length === 1 ? 'draft' : 'drafts'} complete ·
				{/if}
				{lobby.members.length} trainers · {lobby.remaining} species available
			</p>
		{/if}
	</div>
	{#if disconnected}
		<Notice kind="info">
			Live updates are unavailable. Refresh to check the roster and gym settings.
		</Notice>
	{/if}
	{#if !busy && form?.message && !('detailStatus' in form)}
		<div {@attach (node) => node.scrollIntoView({ block: 'nearest' })}>
			<FormMessage {form} />
		</div>
	{/if}
	{#if live}
		<LinkCard
			class="no-underline"
			href={resolve('/(app)/series/[seriesId]/gyms/[gymId]', { seriesId, gymId: live.id })}
			{@attach turnCue(() => (disconnected ? undefined : turn))}
		>
			<span class="ob-cluster justify-between">
				<span class="min-w-0 flex-1 basis-64 wrap-anywhere">
					<strong class="block">Gym {live.position} · {live.label}</strong>
					{#if live.current}
						<span class="block text-sm text-muted" role="status">
							Round {live.current.round} ·
							{#if myTurn}
								<strong
									data-turn-label
									class="inline-block rounded-md bg-accent px-2 py-1 text-sm text-[var(--ob-on-accent)]"
								>
									Your turn
								</strong>
							{:else}
								{live.paused
									? `Paused on ${live.current.trainer}’s pick`
									: `${live.current.trainer} is picking`}
							{/if}
							· {live.current.number - 1} / {lobby.needed} picked
						</span>
					{/if}
				</span>
				<span class="font-semibold text-focus underline underline-offset-4">
					{live.paused ? 'Open paused draft' : myTurn ? 'Make your pick' : 'Open live draft'} →
				</span>
			</span>
		</LinkCard>
		{#if live.current}
			<div class="mt-2">
				<Progress
					label="Draft progress"
					max={lobby.needed}
					value={live.current.number - 1}
					paused={live.paused}
				/>
			</div>
		{/if}
	{:else if lobby.waiting}
		<div class="ob-cluster">
			{#if lobby.isHost && !alone}
				<Link class="ob-button no-underline" href="#gym-setup">Set up gym</Link>
			{/if}
			{#if lobby.inviteUrl}
				<Button
					variant={alone ? 'primary' : 'secondary'}
					disabled={pending === 'replace' || pending === 'remove'}
					onclick={() => lobby.inviteUrl && copy(lobby.inviteUrl)}
				>
					Copy invite link
				</Button>
			{/if}
			<Link class={lobby.isHost ? 'text-sm' : 'ob-button no-underline'} href="#prepare-picks">
				Prepare your picks
			</Link>
		</div>
		{#if feedback && !busy}
			<Notice kind={feedback.failed ? 'error' : 'success'}>
				{#if feedback.failed}
					<Link href="#invite-link">Select the invite link</Link> and copy it manually.
				{:else}
					Invite link copied.
				{/if}
			</Notice>
		{/if}
	{/if}
	<div
		class={[
			'grid items-start gap-5',
			(lobby.waiting || history.length > 0) && '@min-[64rem]/app:grid-cols-[1.25fr_1fr]'
		]}
	>
		{#if lobby.waiting}
			<section id="gym-setup" tabindex="-1" class="ob-surface ob-stack min-w-0 scroll-mt-4">
				{#if lobby.isHost}
					{#if alone}
						<p class="text-muted">
							Share the invite with your group. You can start when another trainer joins.
						</p>
					{:else if lobby.remaining < lobby.needed}
						<Notice kind="info">
							{lobby.remaining} species remain. A new gym needs {lobby.needed}.
						</Notice>
					{/if}
					{#key `${seriesId}:${history.length}`}
						<GymSetup
							{seriesId}
							revision={lobby.revision}
							preview={lobby.preview}
							first={!history.length}
							canStart={!busy && !alone && lobby.remaining >= lobby.needed}
							errors={form && !form.success ? form.errors : undefined}
						/>
					{/key}
					{#if history.length}
						{#if ending}
							<form method="POST" action="?/finish" class="ob-stack" use:enhance={submit}>
								<input type="hidden" name="revision" value={lobby.revision} />
								<p>Results will stay available, but no more gyms can start.</p>
								<div class="ob-cluster">
									<Button type="submit" disabled={busy} busy={pending === 'finish'}>
										{pending === 'finish' ? 'Ending series…' : 'Confirm end'}
									</Button>
									<Button
										type="button"
										variant="secondary"
										disabled={busy}
										onclick={() => (ending = false)}
									>
										Cancel
									</Button>
								</div>
							</form>
						{:else}
							<Button variant="secondary" disabled={busy} onclick={() => (ending = true)}>
								End series
							</Button>
						{/if}
					{/if}
				{:else}
					<GymPreview preview={lobby.preview} position={history.length + 1} />
				{/if}
			</section>
		{/if}
		<div class="grid min-w-0 gap-5">
			{#if lobby.waiting && history.length}{@render results()}{/if}
			{@render trainers()}
		</div>
		{#if !lobby.waiting && history.length}{@render results()}{/if}
	</div>
	{#if lobby.waiting}
		<section id="prepare-picks" tabindex="-1" class="grid min-w-0 scroll-mt-4 gap-3">
			<div class="ob-cluster justify-between">
				<h2>Prepare your picks</h2>
				<p class="text-sm text-muted">
					Star Pokémon in the Pokédex, then rank them in My shortlist.
				</p>
			</div>
			{#key seriesId}
				<PokedexDisplay
					active
					readOnly
					{favorites}
					trainerId={lobby.viewerId}
					shortlistKey={`${seriesId}:${history.length + 1}`}
					drafted={lobby.drafted}
					scouting={lobby.preview}
					preview={form?.success && 'selectedPokemon' in form ? form.selectedPokemon : undefined}
					previewNotice={form?.success && 'detailStatus' in form ? form.message : undefined}
				/>
			{/key}
		</section>
	{/if}
</div>

{#snippet trainers()}
	<section class="ob-surface ob-stack min-w-0">
		<div class="ob-cluster justify-between">
			<h2>{history.length ? 'Standings' : `Trainers (${lobby.members.length})`}</h2>
			{#if live}
				<p class="text-sm font-semibold text-muted">Roster locked</p>
			{/if}
		</div>
		{#if history.length}
			<p class="text-sm text-muted">Ranked by badges. Tied trainers share a place.</p>
		{/if}
		{#key seriesId}
			<TrainerStandings {seriesId} members={lobby.members} gyms={lobby.gyms} {favorites} />
		{/key}
		{#if lobby.waiting}
			{#snippet draftRules()}
				<div class="grid gap-3 text-sm">
					<p>
						Each trainer gets {TEAM_SIZE} picks. The order shuffles for each gym and reverses each round.
						Each species can be picked only once per series. Evolutions count separately.
					</p>
					{#if !history.length}
						<p class="font-semibold text-focus">{lobby.remaining} species available</p>
					{/if}
				</div>
			{/snippet}
			<Accordion items={[{ id: 'draft-rules', label: 'Draft rules', content: draftRules }]} />
		{/if}
		{#if lobby.inviteUrl}
			<TextField
				id="invite-link"
				label="Group invite link"
				hint="Anyone with this link can sign in and join. Share it only with your group."
				value={lobby.inviteUrl}
				readonly
				onfocus={(event) => event.currentTarget.select()}
				onclick={(event) => event.currentTarget.select()}
			/>
			{#if data.replaced && !feedback && !replacing && !form && !busy}
				<Notice kind="success">Link replaced. The old link no longer works.</Notice>
			{/if}
			{#if replacing}
				<p>The old link will stop working. Current trainers stay in the series.</p>
				<form method="POST" action="?/replace" class="ob-cluster" use:enhance={submit}>
					<Button type="submit" disabled={busy} busy={pending === 'replace'}>
						{pending === 'replace' ? 'Replacing link…' : 'Replace link'}
					</Button>
					<Button
						type="button"
						variant="secondary"
						disabled={busy}
						onclick={() => (replacing = false)}
					>
						Cancel
					</Button>
				</form>
			{:else}
				<Button
					type="button"
					variant="secondary"
					class="justify-self-start"
					disabled={busy}
					onclick={() => (replacing = true)}
				>
					Replace invite link
				</Button>
			{/if}
		{/if}
		{#if lobby.isHost}
			{#key seriesId}
				<SeriesManagement {lobby} bind:pending />
			{/key}
		{/if}
	</section>
{/snippet}
