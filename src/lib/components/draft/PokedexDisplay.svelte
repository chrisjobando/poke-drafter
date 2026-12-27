<script lang="ts">
	import { applyAction, enhance, type SubmitFunction } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { Drawer, Notice } from '@chrisjobando/obando-ui/svelte';
	import BrowseDialog from './BrowseDialog.svelte';
	import GymShortlist from './GymShortlist.svelte';
	import { onDestroy, untrack } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { rankDex } from '#lib/series/pokedex.ts';
	import { findSpecies } from '#lib/series/catalog.ts';
	import { createFavorites, type Favorites } from '../store/favorites.svelte.ts';
	import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
	import type { Scouting } from '#lib/series/scouting.ts';
	import { capitalizeFirstLetter } from '#lib/utils.ts';
	import {
		createPokemonSelection,
		type DraftPick,
		type PreviewSubmit
	} from '../store/pokemonSelectionStore.svelte.ts';
	import PickIndicator from '../pokemon/PickIndicator.svelte';
	import PokemonInformationDisplay from '../pokemon/PokemonInformationDisplay.svelte';
	import PokemonSearch from './PokemonSearch.svelte';
	import PokemonBrowser from './PokemonBrowser.svelte';
	import type { PlayerCapture } from './PickCapture.svelte';
	import './pokedex.css';

	interface Props {
		active: boolean;
		readOnly?: boolean;
		trainerId: string;
		shortlistKey?: string;
		favorites?: Favorites;
		resetKey?: string;
		preview?: IPokemonDetails;
		previewNotice?: string;
		message?: string;
		names?: string[];
		drafted?: ReadonlyMap<string, DraftPick>;
		onpick?: (capture: PlayerCapture) => void;
		oncommitted?: (revision: number) => Promise<void>;
		holdOpen?: boolean;
		turn?: { number: number; revision: number };
		scouting?: Scouting;
		onconflict?: (message: string) => Promise<void>;
	}
	const {
		active,
		readOnly = false,
		trainerId,
		shortlistKey,
		favorites = createFavorites(() => trainerId),
		resetKey,
		preview,
		previewNotice,
		message,
		names,
		drafted,
		onpick,
		oncommitted,
		holdOpen = false,
		turn,
		scouting,
		onconflict
	}: Props = $props();
	const selection = createPokemonSelection(() => preview);
	// Only species details are reusable. Pick status and matchup scores come from the live board.
	const previews = new SvelteMap<string, IPokemonDetails>();
	const entries = $derived(active ? rankDex(drafted, scouting, names) : []);
	const selectedId = $derived(
		selection.selectedPokemon && findSpecies(selection.selectedPokemon.name)?.id
	);
	const selectedEntry = $derived(entries.find((entry) => entry.id === selectedId));
	let lookup = $state<AbortController>();
	let errorMessage = $derived(message);
	let basicNotice = $derived(previewNotice);
	let drawer = $state(false);
	let browsing = $state(false);
	let browseDismissing = false;
	let favoritesOnly = $state(false);
	let narrow = $state(false);
	let submission = $state.raw<{ name: string; number?: number; revision?: number }>();
	// The board, not a delayed POST reply, owns the next distinct snake pick.
	const confirmed = $derived(
		submission &&
			turn &&
			submission.number !== undefined &&
			submission.revision !== undefined &&
			turn.number > submission.number &&
			turn.revision > submission.revision &&
			drafted?.get(submission.name)?.mine &&
			drafted.get(submission.name)?.pick === submission.number
	);
	const drafting = $derived(!!submission && !confirmed);
	let lastReset = untrack(() => resetKey);

	function resize(width: number) {
		narrow = width < 700;
		if (!narrow) drawer = false;
	}

	function cancelLookup() {
		lookup?.abort();
		lookup = undefined;
	}

	function clearPreview() {
		cancelLookup();
		selection.selectedPokemon = undefined;
		basicNotice = undefined;
		errorMessage = undefined;
	}

	let destroyed = false;
	onDestroy(() => {
		destroyed = true;
		lookup?.abort();
	});

	$effect(() => {
		// Cancel stale lookups and close the phone dialog when the turn changes.
		if (!active || resetKey !== lastReset) {
			lastReset = resetKey;
			untrack(() => {
				drawer = false;
				browsing = false;
				previews.clear();
				selection.pokemonName = '';
				clearPreview();
			});
		}
	});

	const submitPreview =
		(fromFamily: boolean, fromBrowser = false): PreviewSubmit =>
		({ controller, cancel, formData }) => {
			if (!active || drafting || (browsing && browseDismissing)) return cancel();
			const name = formData.get('pokemon_name');
			if (fromFamily || (fromBrowser && !narrow)) {
				// Keep the current entry visible until the next scan resolves.
				cancelLookup();
				errorMessage = undefined;
				if (name === selection.selectedPokemon?.name && !basicNotice) return cancel();
			} else {
				clearPreview();
			}
			function showPreview(pokemon: IPokemonDetails, notice?: string) {
				selection.selectedPokemon = pokemon;
				basicNotice = notice;
				if (!fromFamily) drawer = narrow && (!fromBrowser || browsing);
			}
			const cached = typeof name === 'string' && previews.get(name);
			if (cached) {
				showPreview(cached);
				return cancel();
			}
			lookup = controller;
			return async ({ result }) => {
				if (destroyed || controller.signal.aborted || lookup !== controller) return;
				lookup = undefined;
				if (result.type === 'success' && result.data) {
					const { selectedPokemon: pokemon, detailStatus, message } = result.data;
					if (detailStatus !== 'basic') previews.set(pokemon.name, pokemon);
					showPreview(pokemon, detailStatus === 'basic' ? message : undefined);
				} else if (result.type === 'failure') {
					if (result.status === 403 || result.status === 404) {
						drawer = false;
						clearPreview();
					}
					errorMessage = result.data?.message || 'Could not load this Pokémon.';
				} else if (result.type === 'error') {
					errorMessage = 'Could not load this Pokémon. Check your connection and try again.';
				} else {
					await applyAction(result);
				}
			};
		};

	const inspect: PreviewSubmit = (event) => {
		selection.pokemonName = '';
		return submitPreview(false, true)(event);
	};

	const submitDraft: SubmitFunction<{ revision: number }, { message: string }> = ({
		action,
		cancel,
		formData,
		formElement
	}) => {
		const pokemon = selection.selectedPokemon;
		if (
			readOnly ||
			drafting ||
			lookup ||
			!active ||
			!pokemon ||
			drafted?.has(pokemon.name) ||
			formData.get('pokemon_name') !== pokemon.name
		)
			return cancel();
		// A Realtime insert can clear the preview before the form response arrives.
		const portrait = formElement
			.closest('.ob-stack')
			?.querySelector('.dex-portrait')
			?.getBoundingClientRect();
		const submitted = { name: pokemon.name, number: turn?.number, revision: turn?.revision };
		submission = submitted;
		errorMessage = undefined;
		return async ({ result }) => {
			// Realtime can close the Pokédex on the final pick before its POST returns.
			if (
				result.type === 'success' &&
				portrait &&
				action.pathname === location.pathname &&
				!matchMedia('(prefers-reduced-motion: reduce)').matches
			) {
				onpick?.({ name: pokemon.name, portrait, avatar_url: pokemon.avatar_url });
			}
			if (destroyed || submission !== submitted) return;
			try {
				// A confirmed response still retires its own request in finally.
				if (confirmed) return;
				if (result.type === 'success') {
					browsing = false;
					if (oncommitted && result.data) await oncommitted(result.data.revision);
					else await refreshAll();
					if (submission !== submitted || confirmed) return;
					drawer = false;
					selection.pokemonName = '';
					clearPreview();
				} else if (result.type === 'failure') {
					const problem = result.data?.message || 'Draft failed.';
					if (result.status === 409 && onconflict) {
						browsing = false;
						drawer = false;
						await onconflict(problem);
					} else errorMessage = problem;
				} else if (result.type === 'error') {
					errorMessage = 'Could not confirm your pick. Refresh the board before trying again.';
				} else {
					await applyAction(result);
				}
			} finally {
				if (submission === submitted) submission = undefined;
			}
		};
	};
</script>

{#snippet details(pokemon: IPokemonDetails)}
	{@const pick = drafted?.get(pokemon.name)}
	<div class="ob-stack">
		<form
			class="dex-readout"
			method="POST"
			action="?/previewPokemon"
			use:enhance={submitPreview(true)}
			aria-busy={!!lookup}
		>
			{#if basicNotice}
				<div class="ob-cluster mb-2 text-sm">
					<span role="status">{basicNotice}</span>
					<button
						type="submit"
						name="pokemon_name"
						value={pokemon.name}
						class="min-h-11 cursor-pointer font-semibold text-focus underline"
						disabled={drafting || !!lookup || !active}
					>
						{lookup ? 'Scanning…' : 'Retry details'}
					</button>
				</div>
			{/if}
			<PokemonInformationDisplay
				{pokemon}
				{drafted}
				{scouting}
				{favorites}
				entry={selectedEntry}
				inspecting={browsing || !!basicNotice}
				disabled={drafting || !active}
			/>
		</form>
		<div aria-live="polite">
			{#if errorMessage}<Notice kind="error">{errorMessage}</Notice>{/if}
			{#if pick && !lookup}
				<button type="button" disabled class={['dex-taken', { mine: pick.mine }]}>
					<PickIndicator {pick} full />
				</button>
			{:else if !readOnly}
				<form method="POST" action="?/draftPokemon" use:enhance={submitDraft}>
					{#if turn}
						<input type="hidden" name="turn" value={turn.number} />
						<input type="hidden" name="revision" value={turn.revision} />
					{/if}
					<input type="hidden" name="pokemon_name" value={pokemon.name} />
					<button
						class="dex-gold w-full"
						type="submit"
						disabled={drafting || !!lookup}
						aria-busy={drafting || !!lookup}
					>
						{drafting
							? 'Drafting…'
							: lookup
								? 'Scanning…'
								: `Draft ${capitalizeFirstLetter(pokemon.name)}`}
					</button>
				</form>
			{/if}
		</div>
	</div>
{/snippet}

{#if shortlistKey}
	<GymShortlist
		{trainerId}
		gym={shortlistKey}
		{favorites}
		{drafted}
		busy={drafting || !!lookup || !active}
		submit={(event) => {
			selection.pokemonName = '';
			return submitPreview(false)(event);
		}}
	/>
{/if}

<section
	aria-label="Pokédex"
	class={['dex', { closed: !active && !holdOpen && !drafting }]}
	bind:clientWidth={null, resize}
>
	<div class="dex-stage" inert={!active}>
		<div class="dex-shell">
			<div class="dex-head">
				<div class="dex-lights" aria-hidden="true">
					<span class="dex-lens"></span><i></i><i></i><i></i>
				</div>
				<h2>Pokédex</h2>
			</div>
			<div class="dex-lid">
				<div class="dex-controls">
					{#key `${active}:${resetKey}`}
						<PokemonSearch
							{selection}
							{entries}
							{favorites}
							{selectedId}
							submit={submitPreview(false)}
							onclear={clearPreview}
							onbrowse={(saved) => {
								if (browsing) return;
								browseDismissing = false;
								favoritesOnly = saved;
								browsing = true;
							}}
							loading={!!lookup}
							disabled={drafting || !active}
						/>
					{/key}
					{#if narrow && errorMessage && !drawer}
						<div class="rounded-lg bg-surface" aria-live="polite">
							<Notice kind="error">{errorMessage}</Notice>
						</div>
					{/if}
					{#if narrow}
						<button
							type="button"
							class="dex-gold"
							disabled={!selection.selectedPokemon || drafting || !!lookup}
							onclick={() => (drawer = true)}
						>
							{lookup
								? 'Scanning…'
								: selection.selectedPokemon
									? `Review ${capitalizeFirstLetter(selection.selectedPokemon.name)}`
									: 'Review selection'}
						</button>
					{/if}
				</div>
				<div class="dex-cover" aria-hidden="true">
					<img src="/favicon.png" width="76" height="76" alt="" />
					<strong>Pokédex</strong>
					<span></span>
				</div>
			</div>
			<div class="dex-hinge" aria-hidden="true"></div>
			{#if !narrow}
				<section class="dex-panel" aria-label="Pokémon details">
					<div class="dex-bezel">
						<div class="dex-screen" aria-live="polite">
							{#if selection.selectedPokemon && !browsing}
								{@render details(selection.selectedPokemon)}
							{:else if errorMessage}
								<Notice kind="error">{errorMessage}</Notice>
							{:else}
								<div class="dex-standby">
									<svg
										aria-hidden="true"
										viewBox="0 0 96 84"
										fill="none"
										stroke="currentColor"
										stroke-width="3"
									>
										<path d="M4 20V4h16m56 0h16v16M4 64v16h16m56 0h16V64" />
										<circle cx="48" cy="42" r="26" stroke-dasharray="3 4" />
										<path fill="currentColor" stroke="none" d="M46 23h12l-8 14h12L38 63l6-18H33z" />
									</svg>
									<h3>{lookup ? 'Scanning…' : 'Ready to scan'}</h3>
									<p>Search by name or press a blue key to preview a Pokémon.</p>
								</div>
							{/if}
						</div>
						<div class="dex-speaker" aria-hidden="true"></div>
					</div>
				</section>
			{/if}
		</div>
	</div>
	{#if browsing}
		<BrowseDialog
			ondismiss={() => {
				browseDismissing = true;
				cancelLookup();
			}}
			onclose={() => {
				browsing = false;
			}}
		>
			<PokemonBrowser
				{entries}
				{favorites}
				{favoritesOnly}
				{selectedEntry}
				{narrow}
				{drafting}
				loading={!!lookup}
				message={!selection.selectedPokemon ? errorMessage : undefined}
				initialQuery={selection.pokemonName.trim()}
				portrait={selection.selectedPokemon?.avatar_url}
				submit={inspect}
			>
				{#if selection.selectedPokemon}
					{@render details(selection.selectedPokemon)}
				{/if}
			</PokemonBrowser>
		</BrowseDialog>
	{/if}
	<Drawer title="Pokémon details" bind:open={drawer}>
		{#if narrow && selection.selectedPokemon}
			{@render details(selection.selectedPokemon)}
		{/if}
	</Drawer>
</section>
