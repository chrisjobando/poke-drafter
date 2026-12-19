<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { Button, Notice, Select, Switch } from '@chrisjobando/obando-ui/svelte';
	import { AppShell } from '#lib/components/index.ts';
	import { DraftDisplay, PokedexDisplay } from '#lib/components/draft/index.ts';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
	import { board, names, phases, player, totalPicks, type DemoDraft } from '../../draft.ts';
	import PickCapture, { type Capture } from './PickCapture.svelte';

	interface Props {
		data: { draft: DemoDraft; warning?: string };
		form?: { success: boolean; message: string; selectedPokemon?: IPokemonDetails } | null;
	}
	const { data, form }: Props = $props();
	const options = [
		{ value: '', label: 'Jump to phase…', disabled: true },
		...Object.entries(phases).map(([value, label]) => ({ value, label }))
	];
	const draft = $derived(data.draft);
	const game = $derived(draft && board(draft));
	const myTurn = $derived(game?.current === player);
	const opponentTurn = $derived(!!game?.current && !myTurn);
	let autoplay = $state(false);
	let pending = $state(false);
	let stepForm = $state<HTMLFormElement>();
	let phaseForm: HTMLFormElement;
	let phase = $state('');
	let scenario = $state(0);
	let boardElement: HTMLDivElement;
	let capture = $state<Capture>();
	const arriving = $derived(capture && game?.lastPick === capture.name);

	function capturePick(name: string) {
		if (!game || pending || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const portrait = boardElement.querySelector('.dex-portrait');
		if (portrait) capture = { name, portrait: portrait.getBoundingClientRect() };
	}

	const simulate: SubmitFunction = ({ cancel, formElement }) => {
		if (pending) return cancel();
		capture = undefined;
		const switching = formElement !== stepForm;
		const opponent = switching ? null : game?.current;
		const previousCount = draft?.picks.length;
		if (switching) autoplay = false;
		pending = true;
		return async ({ result, update }) => {
			try {
				if (result.type !== 'success') autoplay = false;
				await update({ reset: false });
				if (result.type === 'success') {
					if (switching) scenario++;
					else if (
						opponent &&
						opponent !== player &&
						game?.lastTrainer === opponent &&
						previousCount !== undefined &&
						draft?.picks.length === previousCount + 1 &&
						game.lastPick &&
						!matchMedia('(prefers-reduced-motion: reduce)').matches
					) {
						capture = { name: game.lastPick, trainer: opponent };
					}
				}
				if (!game?.current) autoplay = false;
			} finally {
				phase = '';
				pending = false;
			}
		};
	};

	$effect(() => {
		const form = stepForm;
		if (!form || !autoplay || !opponentTurn || pending) return;
		const timer = setTimeout(() => form.requestSubmit(), 1500);
		return () => clearTimeout(timer);
	});
</script>

<svelte:head>
	<title>Local demo | PokeDrafter</title>
</svelte:head>

<AppShell>
	<div class="practice-board relative grid gap-5" bind:this={boardElement}>
		<section class="ob-surface flex flex-wrap items-end gap-x-4 gap-y-2" aria-label="Demo controls">
			<div class="mr-auto">
				<h2 class="text-lg">Local demo</h2>
				<p class="text-sm text-muted">Playing as {player} · No live data</p>
			</div>
			<form
				class="flex flex-wrap items-end gap-3"
				action="?/phase"
				method="POST"
				bind:this={phaseForm}
				use:enhance={simulate}
			>
				<Select
					label="Draft phase"
					name="phase"
					bind:value={phase}
					{options}
					disabled={pending}
					onchange={() => phaseForm.requestSubmit()}
				/>
				<Button variant="secondary" type="submit" name="reset" value="yes" disabled={pending}>
					Reset
				</Button>
			</form>
			{#if game?.current}
				<Switch label="Autoplay opponents" bind:checked={autoplay} />
				{#if opponentTurn}
					<form method="POST" action="?/step" bind:this={stepForm} use:enhance={simulate}>
						<Button type="submit" disabled={pending || autoplay}>
							Simulate {game.current}’s pick
						</Button>
					</form>
				{/if}
			{/if}
		</section>
		{#if data.warning}<Notice kind="info">{data.warning}</Notice>{/if}
		{#if form && !form.success && !myTurn}<Notice kind="error">{form.message}</Notice>{/if}
		{#if draft && game}
			<div
				class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-5 sm:p-7"
			>
				<h1 class="ob-title">{game.current ? 'Draft board' : 'Final teams'}</h1>
				<p class="draft-status rounded-md py-1 pr-2 font-medium" role="status">
					{#if !game.current}
						Gym complete · All {totalPicks} picks made
					{:else}
						Round {game.round} of {TEAM_SIZE} ·
						{#if myTurn}
							{game.lastTrainer === player ? 'Your pick again' : 'Your pick'}
						{:else}
							{game.current} is picking
						{/if}
						· {game.next ? `Next: ${game.next}` : 'Last pick'}
					{/if}
				</p>
			</div>
			<div class="ob-cluster justify-between text-sm">
				<p class="font-semibold">{draft.picks.length} / {totalPicks} picked</p>
				{#if game.current}
					<p>Round {game.round} order: {game.roundOrder.join(' → ')}</p>
				{/if}
				{#if game.lastPick}
					<p>Last pick: <strong>{game.lastTrainer}</strong> picked {game.lastPick}</p>
				{/if}
			</div>
			<PokedexDisplay
				active={myTurn}
				onpick={capturePick}
				holdOpen={arriving && capture && 'portrait' in capture}
				resetKey={`${scenario}:${draft.picks.length}`}
				{names}
				drafted={game.drafted}
				preview={form?.selectedPokemon}
				message={form && !form.success ? form.message : undefined}
			/>
			<DraftDisplay
				activeTrainer={game.current}
				trainerName={player}
				trainerPokemonData={game.mine}
				otherTrainerData={game.others}
				userActive={myTurn}
				teamFull={game.mine.length === TEAM_SIZE}
			/>
			{#if capture && arriving}
				{#key capture.name}
					<PickCapture {capture} onfinish={() => (capture = undefined)} />
				{/key}
			{/if}
		{:else}
			<section class="ob-surface auth-panel mx-auto">
				<div class="summit min-h-32 min-[46rem]:min-h-96" aria-hidden="true"></div>
				<div class="auth-form">
					<h1>No active draft</h1>
					<p>
						Start a practice gym with Ada, Ben and Cam. The order shuffles once, then reverses each
						round.
					</p>
				</div>
			</section>
		{/if}
		{#if !game?.current}
			<form action="?/phase" method="POST" use:enhance={simulate} class="justify-self-center">
				<Button type="submit" name="phase" value="start" disabled={pending}>
					{game ? 'Play again' : 'Start draft'}
				</Button>
			</form>
		{/if}
	</div>
</AppShell>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.practice-board :global(.dex-entry) {
			position: relative;
			overflow: clip;
			overflow-clip-margin: 3px;
		}
		.practice-board :global(.dex-entry)::after {
			content: '';
			position: absolute;
			inset: 0;
			pointer-events: none;
			background: linear-gradient(transparent 77%, #49dfed38 98%, #48d9de 99%, #defeff);
			animation: scan 420ms ease-out both;
		}
		.practice-board :global(.dex-portrait > *) {
			animation: resolve-portrait 340ms var(--ob-ease);
		}
	}
	@keyframes scan {
		from {
			transform: translateY(-100%);
		}
		80% {
			opacity: 1;
		}
		to {
			transform: translateY(0);
			opacity: 0;
		}
	}
	@keyframes resolve-portrait {
		from {
			opacity: 0.3;
			transform: scale(0.65);
		}
		65% {
			transform: scale(1.1);
		}
		to {
			transform: scale(1);
		}
	}
</style>
