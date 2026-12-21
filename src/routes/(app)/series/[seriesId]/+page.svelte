<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button, Notice, TextField } from '@chrisjobando/obando-ui/svelte';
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
	import { createFavorites } from '#lib/components/store/favorites.svelte.ts';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import { watchSeries } from '#lib/series/realtime.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	const lobby = $derived(data.lobby);
	const seriesId = $derived(lobby.id);
	const client = $derived(data.supabase);
	let disconnected = $state(false);
	let copyResult = $state<{ link: string; failed: boolean }>();
	const feedback = $derived(copyResult?.link === lobby.inviteUrl ? copyResult : undefined);
	let replacing = $state(false);
	let ending = $state(false);
	let pending = $state<string>();
	const busy = $derived(!!pending);
	const live = $derived(lobby.gyms.find((gym) => !gym.completed_at));
	const myTurn = $derived(live?.current?.mine && !live.paused);
	const history = $derived(lobby.gyms.filter((gym) => gym.completed_at));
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
				(offline) => (disconnected = offline)
			).stop
	);
</script>

<svelte:head><title>{myTurn ? 'Your turn · ' : ''}{lobby.name} | PokeDrafter</title></svelte:head>

<div class="grid gap-5">
	<div class="ob-cluster justify-between">
		<a class="text-sm" href={resolve('/(app)/series')}>← My series</a>
		{#if lobby.status !== 'complete'}
			{#key seriesId}
				<TurnSound turns={myTurn && live?.current ? [`${live.id}:${live.current.number}`] : []} />
			{/key}
		{/if}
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
				{history.length}
				{history.length === 1 ? 'draft' : 'drafts'} complete · {lobby.members.length} trainers · {lobby.remaining}
				species available
			</p>
		{/if}
	</div>
	{#if !busy && form?.message && !('detailStatus' in form)}
		<div {@attach (node) => node.scrollIntoView({ block: 'nearest' })}>
			<FormMessage {form} />
		</div>
	{/if}
	{#if live}
		<a
			class="ob-surface ob-cluster justify-between no-underline"
			href={resolve('/(app)/series/[seriesId]/gyms/[gymId]', { seriesId, gymId: live.id })}
		>
			<span class="min-w-0 flex-1 basis-64 wrap-anywhere">
				<strong class="block">Gym {live.position} · {live.label}</strong>
				{#if live.current}
					<span class="block text-sm text-muted" role="status">
						Round {live.current.round} · {live.paused
							? `Paused on ${live.current.trainer}’s pick`
							: myTurn
								? 'Your turn'
								: `${live.current.trainer} is picking`} · {live.current.number - 1} / {lobby.needed} picked
					</span>
					<progress
						class="mt-2 block h-2 w-full accent-[var(--ob-accent)]"
						aria-label="Draft progress"
						max={lobby.needed}
						value={live.current.number - 1}
					></progress>
				{/if}
			</span>
			<span class="font-semibold text-focus underline underline-offset-4">
				{live.paused ? 'Open paused draft' : myTurn ? 'Make your pick' : 'Open live draft'} →
			</span>
		</a>
	{/if}
	<div class="grid items-start gap-5 @min-[64rem]/app:grid-cols-[1fr_1.25fr]">
		<section class="ob-surface ob-stack min-w-0">
			<div class="ob-cluster justify-between">
				<h2>{history.length ? 'Standings' : `Trainers (${lobby.members.length})`}</h2>
				<RefreshSeries id={seriesId} />
			</div>
			{#if disconnected}
				<Notice kind="info">
					Live updates are unavailable. Refresh to check the roster and gym settings.
				</Notice>
			{/if}
			{#if history.length}
				<p class="text-sm text-muted">Ranked by badges. Tied trainers share a place.</p>
			{/if}
			{#key seriesId}
				<TrainerStandings {seriesId} members={lobby.members} gyms={lobby.gyms} {favorites} />
			{/key}
			{#if lobby.waiting}
				<div class="border-t border-line/30 pt-4">
					<div class="ob-cluster justify-between">
						<h2>Draft rules</h2>
						{#if !history.length}<strong class="text-sm text-focus">
								{lobby.remaining} species available
							</strong>{/if}
					</div>
					<p class="mt-2 text-sm">
						{TEAM_SIZE} picks per trainer. The order is shuffled for each gym and reverses every round.
						A species can only be picked once in the series. Evolutions count separately.
					</p>
				</div>
			{/if}
			{#if lobby.inviteUrl}
				<h2 class="border-t border-line/30 pt-4">Invite trainers</h2>
				<p class="text-muted">
					Anyone with this link can sign in and join. Share it only with your group.
				</p>
				<TextField
					label="Group invite link"
					value={lobby.inviteUrl}
					readonly
					onclick={(event) => event.currentTarget.select()}
				/>
				<Button
					disabled={pending === 'replace' || pending === 'remove'}
					onclick={() => lobby.inviteUrl && copy(lobby.inviteUrl)}
				>
					Copy invite link
				</Button>
				{#if feedback && !busy}
					<Notice kind={feedback.failed ? 'error' : 'success'}>
						{feedback.failed
							? 'Select the link above and copy it manually.'
							: 'Invite link copied.'}
					</Notice>
				{/if}
				{#if data.replaced && !feedback && !replacing && !form && !busy}
					<Notice kind="success">Link replaced. The old link no longer works.</Notice>
				{/if}
				{#if replacing}
					<p>
						Replacing the link stops new joins through the old one. Current trainers stay in the
						series.
					</p>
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
					<button
						type="button"
						class="min-h-11 cursor-pointer text-sm font-semibold text-focus underline underline-offset-4 disabled:cursor-not-allowed disabled:opacity-50"
						disabled={busy}
						onclick={() => (replacing = true)}
					>
						Replace invite link
					</button>
				{/if}
			{/if}
			{#if lobby.isHost}
				{#key seriesId}
					<SeriesManagement {lobby} bind:pending />
				{/key}
			{/if}
		</section>
		<section class="ob-surface ob-stack min-w-0">
			{#if lobby.waiting && !lobby.isHost}
				<GymPreview preview={lobby.preview} position={history.length + 1} />
			{/if}
			{#if history.length}
				<h2>Gym results</h2>
				{#each history as gym (gym.id)}
					<a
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
					</a>
				{/each}
			{:else if live}
				<h2>Roster locked</h2>
				<p class="text-muted">All six rounds are saved. Open the live draft to follow each pick.</p>
			{/if}
			{#if lobby.isHost && lobby.waiting}
				{#if lobby.members.length < 2}
					<p class="text-muted">
						At least two trainers are needed. Share the invite to get started.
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
						canStart={!busy && lobby.members.length >= 2 && lobby.remaining >= lobby.needed}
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
			{/if}
		</section>
	</div>
	{#if lobby.waiting}
		<section class="grid min-w-0 gap-3">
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
