<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { Button, Notice } from '@chrisjobando/obando-ui/svelte';
	import {
		DraftDisplay,
		PickCapture,
		PokedexDisplay,
		type Capture
	} from '#lib/components/draft/index.ts';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import { TypeBadges } from '#lib/components/pokemon/index.ts';
	import { getWeaknesses } from '#lib/typeChart.ts';
	import { capitalizeFirstLetter } from '#lib/utils.ts';
	import { watchSeries } from '#lib/series/realtime.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	const board = $derived(data.board);
	const scouting = $derived(board.scouting);
	const seriesId = $derived(board.seriesId);
	const gymId = $derived(board.gymId);
	const client = $derived(data.supabase);
	let offline = $state(false);
	let conflict = $state<{ message: string; revision: number }>();
	let capture = $state<Capture>();
	const arriving = $derived(capture && board.last?.name === capture.name);

	$effect(() => {
		const gym = gymId;
		if (untrack(() => board.complete)) return;
		let last = untrack(() => board.last?.number ?? 0);
		return watchSeries(
			client,
			seriesId,
			() => board.revision,
			(value) => (offline = value),
			() => {
				const pick = board.last;
				if (board.gymId !== gym || !pick || pick.number <= last) return;
				last = pick.number;
				if (!pick.mine && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
					capture = { name: pick.name, trainer: pick.trainer };
				}
			}
		);
	});

	async function refresh() {
		await invalidate(`series:${seriesId}`);
	}
</script>

<svelte:head><title>{board.label} | {board.name} | PokeDrafter</title></svelte:head>

<div class="relative grid gap-5">
	<nav class="ob-cluster justify-between" aria-label="Series navigation">
		<a
			class="min-w-0 text-sm wrap-anywhere"
			href={resolve('/(app)/series/[seriesId]', { seriesId })}
		>
			← {board.name}
		</a>
		{#if !board.complete}
			<Button variant="secondary" onclick={refresh}>Refresh</Button>
		{/if}
	</nav>
	<div
		class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-5 @min-[40rem]/app:p-7"
	>
		<p class="text-sm font-semibold">
			Gym {board.position} · {board.complete ? 'Results' : 'Live draft'}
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
				{#if board.myTurn}
					{board.last?.mine ? 'Your pick again' : 'Your pick'}
				{:else}
					{board.current.name} is picking
				{/if}
				· {board.next ? `Next: ${board.next}` : 'Last pick'}
			{:else}
				Gym complete · All {board.total} picks saved
			{/if}
		</p>
	</div>
	{#if scouting && (scouting.types.length || scouting.team.length)}
		<details class="ob-surface">
			<summary class="cursor-pointer font-heading text-lg font-semibold">
				Scout the gym{scouting.team.length
					? ` · ${scouting.team.length} ${scouting.team.length === 1 ? 'opponent' : 'opponents'}`
					: ''}
			</summary>
			{#each scouting.types as specialty (specialty)}
				<div class="ob-cluster mt-4 text-sm">
					<strong>Strong against pure {specialty}</strong>
					<TypeBadges types={getWeaknesses([specialty]).map(capitalizeFirstLetter)} />
				</div>
			{/each}
			{#if scouting.team.length}
				<ol class="mt-3 grid gap-x-5 @min-[40rem]/app:grid-cols-2 @min-[64rem]/app:grid-cols-3">
					{#each scouting.team as opponent, i (i)}
						<li class="ob-cluster justify-between border-t border-line/30 py-3 text-sm">
							<strong>{opponent.name}</strong>
							<TypeBadges types={opponent.type} />
						</li>
					{/each}
				</ol>
			{/if}
			<p class="mt-2 text-sm text-muted">
				Scouting only. Gym types and the leader’s team don’t restrict your picks.
			</p>
		</details>
	{/if}
	{#if offline && !board.complete}
		<Notice kind="info">Live updates are unavailable. Refresh to see the latest picks.</Notice>
	{/if}
	{#if conflict?.revision === board.revision}<Notice kind="error">{conflict.message}</Notice>{/if}
	{#if board.current}
		<div class="ob-cluster justify-between text-sm">
			<strong>{board.current.number - 1} / {board.total} picked</strong>
			<p class="wrap-anywhere">
				Round order: {board.order.map((member) => member.display_name).join(' → ')}
			</p>
			{#if board.last}<p>
					Last pick: {board.last.trainer} picked <strong>{board.last.name}</strong>
				</p>{/if}
		</div>
	{/if}
	{#if board.current || arriving}
		{#key gymId}
			<PokedexDisplay
				active={board.myTurn}
				trainerId={board.mine.trainerData.id}
				turn={board.current
					? { number: board.current.number, revision: board.revision }
					: undefined}
				resetKey={`${gymId}:${board.current?.number}`}
				drafted={board.drafted}
				{scouting}
				preview={form?.success && 'selectedPokemon' in form ? form.selectedPokemon : undefined}
				message={form && !form.success ? form.message : undefined}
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
	<DraftDisplay
		activeTrainer={board.current?.trainer ?? null}
		trainerName={board.mine.trainerData.display_name}
		trainerPokemonData={board.mine.teamPokemonData}
		otherTrainerData={board.others}
		userActive={board.myTurn}
		teamFull={board.mine.teamPokemonData.length === TEAM_SIZE}
	/>
	{#if board.complete}
		<a class="justify-self-start" href={resolve('/(app)/series/[seriesId]', { seriesId })}>
			Back to series and gym history →
		</a>
	{/if}
	{#if capture && arriving}
		{#key capture.name}
			<PickCapture {capture} onfinish={() => (capture = undefined)} />
		{/key}
	{/if}
</div>
