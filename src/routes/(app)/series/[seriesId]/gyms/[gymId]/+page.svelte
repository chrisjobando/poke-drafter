<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { Accordion, Button, Link, Notice } from '@chrisjobando/obando-ui/svelte';
	import { valueMotion } from '@chrisjobando/obando-ui/refined';
	import {
		DraftDisplay,
		GymBadge,
		PickCapture,
		PokedexDisplay,
		TurnSound,
		type Capture
	} from '#lib/components/draft/index.ts';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import { badgeCue } from '#lib/components/draft/turnCue.svelte.ts';
	import { FormMessage, RefreshSeries } from '#lib/components/forms/index.ts';
	import { unconfirmed } from '#lib/components/forms/unconfirmed.ts';
	import { PokemonPreview, TypeBadges } from '#lib/components/pokemon/index.ts';
	import { getWeaknesses } from '#lib/typeChart.ts';
	import { capitalizeFirstLetter } from '#lib/utils.ts';
	import { watchSeries } from '#lib/series/realtime.ts';
	import { draftPicks, reconnectRecap } from '#lib/series/recap.ts';
	import { findSpecies, spriteUrl } from '#lib/series/catalog.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	const board = $derived(data.board);
	const scouting = $derived(board.scouting);
	const seriesId = $derived(board.seriesId);
	const gymId = $derived(board.gymId);
	const complete = $derived(board.complete);
	const client = $derived(data.supabase);
	let offline = $state(false);
	let knownRevision = $state(0);
	let disconnectedAt: typeof board | undefined;
	let recap = $state.raw<ReturnType<typeof reconnectRecap>>();
	let activityOpen = $state<string>();
	const activity = $derived(draftPicks(board).reverse());
	const teams = $derived([board.mine, ...board.others]);
	const pendingResult = $derived(teams.find((team) => team.outcome === 'pending'));
	let saving = $state<string>();
	let controlling = $state(false);
	let confirmUndo = $state<number>();
	let conflict = $state<{ message: string; revision: number }>();
	let capture = $state<Capture>();
	const arriving = $derived(capture && board.last?.name === capture.name);
	let watcher: ReturnType<typeof watchSeries>;

	$effect(() => {
		const gym = gymId;
		knownRevision = untrack(() => board.revision);
		let last = untrack(() => board.last?.number ?? 0);
		watcher = watchSeries(
			client,
			seriesId,
			complete ? { gymId: gym } : 'draft',
			() => board.revision,
			(value) => {
				const snapshot = untrack(() => board);
				if (snapshot.gymId !== gym) return;
				offline = value;
				if (value) {
					if (disconnectedAt?.gymId !== gym) disconnectedAt = snapshot;
					recap = undefined;
				} else if (disconnectedAt) {
					recap = reconnectRecap(disconnectedAt, snapshot);
					disconnectedAt = undefined;
				}
			},
			() => {
				const pick = board.last;
				if (board.gymId !== gym) return;
				if (!pick || pick.number <= last) {
					last = pick?.number ?? 0;
					return;
				}
				last = pick.number;
				if (!pick.mine && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
					capture = { name: pick.name, trainer: pick.trainer, avatar_url: pick.avatar_url };
				}
			},
			(_, revision) => (knownRevision = Math.max(knownRevision, revision))
		);
		return watcher.stop;
	});

	async function committed(revision: number) {
		const gym = gymId;
		await watcher.refreshTo(revision);
		if (gymId === gym && board.revision < revision) {
			conflict = {
				message: 'Pick saved. Refresh to see the latest board.',
				revision: board.revision
			};
		}
	}

	async function refresh() {
		await invalidate(`series:${seriesId}`);
	}

	function pickAvatar(pick: { name: string; avatar_url?: string | null }) {
		if (pick.avatar_url) return pick.avatar_url;
		const species = findSpecies(pick.name);
		return species ? spriteUrl(species.id) : null;
	}
</script>

{#snippet pickSprite(name: string, avatar_url: string | null | undefined)}
	<span
		class="inline-flex size-6 shrink-0 items-center justify-center align-middle [&>img]:size-6 [&>span]:text-lg"
		aria-hidden="true"
	>
		<PokemonPreview pokemon={{ name, avatar_url: avatar_url ?? null }} />
	</span>
{/snippet}

<svelte:head>
	<title>{board.myTurn ? 'Your turn · ' : ''}{board.label} | {board.name} | PokeDrafter</title>
</svelte:head>

<div
	class="relative grid min-w-0 gap-2 @max-[22rem]/app:-mt-4 @max-[22rem]/app:gap-1 @min-[40rem]/app:gap-4"
>
	<nav class="ob-cluster justify-between" aria-label="Series navigation">
		<Link
			class="ob-button min-w-0 no-underline"
			data-variant="secondary"
			href={resolve('/(app)/series/[seriesId]', { seriesId })}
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
			<span class="min-w-0 text-left wrap-anywhere">{board.name}</span>
		</Link>
		<RefreshSeries id={seriesId} />
	</nav>
	<div
		class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-4 @max-[22rem]/app:gap-1 @max-[22rem]/app:p-3 @min-[40rem]/app:p-7"
	>
		<p class="draft-status rounded-md pr-2 text-sm font-semibold tabular-nums">
			Gym {board.position} · {board.complete
				? 'Results'
				: board.paused
					? 'Draft paused'
					: 'Live draft'}{#if board.current}
				· <span>
					<span class="ob-value" use:valueMotion={board.current.number - 1}>
						<span>{board.current.number - 1}</span>
					</span>
					/ {board.total} picked
				</span>{/if}
		</p>
		<div class="ob-cluster">
			<h1 class="ob-title">{board.label}</h1>
			{#if scouting?.types.length}
				<div class="text-sm text-ink"><TypeBadges types={scouting.types} /></div>
			{/if}
		</div>
		{#if scouting?.leader || scouting?.levelCap}
			<p class="draft-status rounded-md pr-2 text-sm wrap-anywhere">
				{#if scouting.leader}Leader: {scouting.leader}{/if}
				{#if scouting.leader && scouting.levelCap}
					·
				{/if}
				{#if scouting.levelCap}Level cap: {scouting.levelCap}{/if}
			</p>
		{/if}
		<p class="draft-status max-w-full rounded-md py-1 pr-2 font-medium wrap-anywhere" role="status">
			{#if board.current}
				Round {board.current.round} of {TEAM_SIZE} ·
				{#if board.paused}
					{board.current.name} picks when the host resumes
				{:else if board.myTurn}
					{board.last?.mine ? 'Your pick again' : 'Your pick'}
				{:else}
					{board.current.name} is picking
				{/if}
				{#if board.nextPickIn === 1}
					· {board.myTurn ? 'You pick twice in a row' : 'Your pick in 1 turn'}
				{:else}
					· {board.next ? `Next: ${board.next}` : 'Last pick'}
					{#if !board.myTurn && board.nextPickIn}
						· Your pick in {board.nextPickIn} turns
					{/if}
				{/if}
			{:else}
				Draft complete · All {board.total} picks saved
			{/if}
		</p>
	</div>
	{#if board.current}
		<div class="ob-cluster items-start justify-between">
			{#key gymId}
				<TurnSound
					turns={board.myTurn ? [`${gymId}:${board.current.number}`] : []}
					current={!offline && board.revision >= knownRevision}
				/>
			{/key}
			{#if board.isHost}
				<form
					class="ob-cluster"
					aria-label="Host controls"
					method="POST"
					action="?/control"
					use:enhance={({ cancel }) => {
						if (controlling) return cancel();
						controlling = true;
						return async ({ result, update }) => {
							try {
								confirmUndo = undefined;
								if (result.type === 'error') {
									await unconfirmed(
										'Could not confirm the change. Refresh the draft before trying again.'
									);
									return;
								}
								await update({ reset: false, refreshAll: false });
								if (result.type === 'success' || result.status === 409) await refresh();
							} finally {
								controlling = false;
							}
						};
					}}
				>
					<input type="hidden" name="revision" value={board.revision} />
					{#if board.paused && board.last && confirmUndo === board.revision}
						<p class="min-w-0 wrap-anywhere">
							Return <strong>{board.last.name}</strong> to the pool and give pick {board.last
								.number}
							back to {board.last.trainer}? The draft will stay paused.
						</p>
						<div class="ob-cluster">
							<Button type="submit" name="command" value="undo" busy={controlling}>
								{controlling ? 'Undoing…' : 'Confirm undo'}
							</Button>
							<Button
								type="button"
								variant="secondary"
								disabled={controlling}
								onclick={() => (confirmUndo = undefined)}
							>
								Cancel
							</Button>
						</div>
					{:else}
						<div class="ob-cluster">
							{#if board.paused && board.last}
								<Button
									type="button"
									variant="secondary"
									disabled={controlling}
									onclick={() => (confirmUndo = board.revision)}
								>
									Undo last pick
								</Button>
							{/if}
							<Button
								type="submit"
								name="command"
								value={board.paused ? 'resume' : 'pause'}
								variant={board.paused ? 'primary' : 'secondary'}
								busy={controlling}
							>
								{controlling ? 'Updating…' : board.paused ? 'Resume draft' : 'Pause draft'}
							</Button>
						</div>
					{/if}
				</form>
			{/if}
		</div>
	{/if}
	{#if !board.complete && form && !form.success}<FormMessage {form} />{/if}
	{#if offline}
		<Notice kind="info">
			Live updates are unavailable. Refresh to see the latest {board.complete
				? 'results'
				: 'picks'}.
		</Notice>
	{:else if recap?.gymId === gymId && recap.revision === board.revision}
		<Notice kind="info">
			<div class="ob-cluster justify-between">
				<strong>While you were away</strong>
				<Button
					type="button"
					variant="secondary"
					aria-label="Dismiss recap"
					onclick={() => (recap = undefined)}
				>
					Dismiss
				</Button>
			</div>
			{#if recap.picks.length}
				<ol class="grid max-h-44 gap-1 overflow-auto text-sm">
					{#each recap.picks as pick (pick.number)}
						<li>
							{@render pickSprite(pick.name, pickAvatar(pick))}
							#{pick.number} · {pick.trainer} picked <strong>{pick.name}</strong>
						</li>
					{/each}
				</ol>
			{:else}
				<p>The draft changed. Check the current teams below.</p>
			{/if}
		</Notice>
	{/if}
	{#if board.complete}
		<section class="ob-surface grid gap-3" aria-labelledby="battle-results">
			<h2 id="battle-results">Battle results</h2>
			<p class="text-sm text-muted">
				{board.isHost
					? 'Record each trainer’s battle against the gym leader. Change or clear a result to correct it.'
					: 'The host records each trainer’s battle against the gym leader.'}
				Each win earns one badge.
			</p>
			{#if form && !form.success}<FormMessage {form} />{/if}
			{#if board.isHost}
				{#if pendingResult}
					<Link
						class="justify-self-start text-sm wrap-anywhere"
						href={`#result-${pendingResult.trainerData.id}`}
					>
						Next pending: {pendingResult.trainerData.display_name} ↓
					</Link>
				{:else}
					<p class="flex min-h-11 items-center text-sm font-semibold text-[var(--ob-success)]">
						All results recorded
					</p>
				{/if}
			{/if}
			<ul class="divide-y divide-line/30">
				{#each teams as { trainerData: trainer, outcome } (`${gymId}:${trainer.id}`)}
					{@const saved =
						!saving &&
						form?.success &&
						'trainer' in form &&
						form.trainer === trainer.id &&
						form.outcome === outcome}
					<li
						id={`result-${trainer.id}`}
						tabindex="-1"
						class="grid items-center gap-2 py-3 @min-[40rem]/app:grid-cols-[minmax(0,1fr)_auto]"
					>
						<div class="flex min-w-0 items-center gap-3">
							<span
								class="grid h-10 w-9 shrink-0 place-items-center"
								{@attach badgeCue(() =>
									offline ? undefined : outcome === 'win' ? trainer.id : null
								)}
							>
								{#if outcome === 'win'}
									<GymBadge position={board.position} types={scouting?.types ?? []} />
								{/if}
							</span>
							<div class="min-w-0 wrap-anywhere">
								<strong>
									{trainer.display_name}{trainer.id === board.mine.trainerData.id ? ' (you)' : ''}
								</strong>
								<p class="text-sm text-muted" role="status">
									<span class="sr-only">{trainer.display_name}: </span>
									<span>
										{saving === trainer.id
											? 'Saving…'
											: outcome === 'win'
												? 'Win · Badge earned'
												: outcome === 'loss'
													? 'Loss'
													: 'Pending'}
									</span>
									{#if saved}<span class="ml-1 font-semibold text-[var(--ob-success)]">
											· Saved
										</span>{/if}
								</p>
							</div>
						</div>
						{#if board.isHost}
							<form
								method="POST"
								action="?/result"
								class="grid grid-cols-3 gap-2"
								aria-label={`Result for ${trainer.display_name}`}
								use:enhance={({ cancel }) => {
									if (saving) return cancel();
									saving = trainer.id;
									return async ({ result, update }) => {
										try {
											if (result.type === 'error') {
												await unconfirmed(
													'Could not confirm the result. Refresh before trying again.'
												);
												return;
											}
											await update({ reset: false, refreshAll: false });
											if (result.type === 'success' || result.status === 409) await refresh();
										} finally {
											saving = undefined;
										}
									};
								}}
							>
								<input type="hidden" name="trainer" value={trainer.id} />
								<input type="hidden" name="expected" value={outcome} />
								{#each ['win', 'loss', 'pending'] as value (value)}
									<Button
										type="submit"
										name="outcome"
										{value}
										variant={value === outcome ? 'primary' : 'secondary'}
										aria-pressed={value === 'pending' ? undefined : value === outcome}
										disabled={!!saving || value === outcome}
									>
										{value === 'win' ? 'Win' : value === 'loss' ? 'Loss' : 'Clear'}
										<span class="sr-only"> for {trainer.display_name}</span>
									</Button>
								{/each}
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	{#if conflict?.revision === board.revision}<Notice kind="error">{conflict.message}</Notice>{/if}
	{#if !board.paused && (board.current || arriving)}
		{#key gymId}
			<PokedexDisplay
				active={board.myTurn}
				trainerId={board.mine.trainerData.id}
				shortlistKey={board.current ? `${seriesId}:${board.position}` : undefined}
				turn={board.current
					? { number: board.current.number, revision: board.revision }
					: undefined}
				resetKey={`${gymId}:${board.current?.number}`}
				drafted={board.drafted}
				{scouting}
				oncommitted={committed}
				preview={form?.success && 'selectedPokemon' in form ? form.selectedPokemon : undefined}
				previewNotice={form?.success && 'detailStatus' in form ? form.message : undefined}
				onpick={(pick) => {
					conflict = undefined;
					capture = pick;
				}}
				onconflict={async (message) => {
					await refresh();
					conflict = { message, revision: board.revision };
				}}
				holdOpen={arriving && capture && 'portrait' in capture}
			/>
		{/key}
	{/if}
	<div class="grid min-w-0 text-sm">
		{#if scouting && (scouting.types.length || scouting.team.length)}
			{#snippet scoutGym()}
				{#each scouting.types as specialty (specialty)}
					<div class="ob-cluster py-1">
						<strong>Strong against pure {specialty}</strong>
						<TypeBadges types={getWeaknesses([specialty]).map(capitalizeFirstLetter)} />
					</div>
				{/each}
				{#if scouting.team.length}
					<ol class="mt-3 grid gap-x-5 @min-[40rem]/app:grid-cols-2 @min-[64rem]/app:grid-cols-3">
						{#each scouting.team as opponent, i (i)}
							<li class="ob-cluster justify-between border-t border-line/30 py-3">
								<strong>{opponent.name}</strong>
								<TypeBadges types={opponent.type} />
							</li>
						{/each}
					</ol>
				{/if}
				<p class="mt-2 text-muted">
					Scouting only. Gym types and the leader’s team don’t restrict your picks.
				</p>
			{/snippet}
			<Accordion
				items={[
					{
						id: 'scout-gym',
						label: `Scout the gym${scouting.team.length ? ` · ${scouting.team.length} ${scouting.team.length === 1 ? 'opponent' : 'opponents'}` : ''}`,
						content: scoutGym
					}
				]}
			/>
		{/if}
		{#snippet activitySummary()}
			<span>Draft activity</span>
			{#if board.last}
				<span class="ml-2 font-normal wrap-anywhere">
					{@render pickSprite(board.last.name, board.last.avatar_url)}
					Last pick: {board.last.trainer} picked <strong>{board.last.name}</strong>
				</span>
			{/if}
		{/snippet}
		{#snippet activityFeed()}
			{#if activityOpen === 'draft-activity'}
				{#if board.current}
					<p class="mb-2 wrap-anywhere">
						Round order: {board.order.map((member) => member.display_name).join(' → ')}
					</p>
				{/if}
				<ol
					aria-label="Draft picks, newest first"
					aria-live="polite"
					class="max-h-64 divide-y divide-line/30 overflow-y-auto"
				>
					{#each activity as pick (pick.number)}
						<li class="flex flex-wrap items-baseline gap-x-3 py-2">
							<span class="text-muted tabular-nums">
								#{pick.number} · Round {Math.ceil(pick.number / (board.others.length + 1))}
							</span>
							<span class="wrap-anywhere">
								{@render pickSprite(pick.name, pickAvatar(pick))}
								{pick.trainer} picked <strong>{pick.name}</strong>
							</span>
						</li>
					{:else}
						<li class="text-muted">No picks yet.</li>
					{/each}
				</ol>
			{/if}
		{/snippet}
		<Accordion
			items={[
				{
					id: 'draft-activity',
					label: `Draft activity${board.last ? ` Last pick: ${board.last.trainer} picked ${board.last.name}` : ''}`,
					summary: activitySummary,
					content: activityFeed
				}
			]}
			bind:open={activityOpen}
		/>
	</div>
	<DraftDisplay
		activeTrainer={board.paused ? null : (board.current?.trainer ?? null)}
		paused={board.paused}
		trainerName={board.mine.trainerData.display_name}
		portrait={board.mine.trainerData.portrait}
		trainerPokemonData={board.mine.teamPokemonData}
		otherTrainerData={board.others}
		userActive={board.myTurn}
		teamFull={board.mine.teamPokemonData.length === TEAM_SIZE}
	/>
	{#if board.complete}
		<Link
			class="ob-button justify-self-start no-underline"
			data-variant="secondary"
			href={resolve('/(app)/series/[seriesId]', { seriesId })}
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
			<span>Back to series and gym history</span>
		</Link>
	{/if}
	{#if capture && arriving}
		{#key capture.name}
			<PickCapture {capture} onfinish={() => (capture = undefined)} />
		{/key}
	{/if}
</div>
