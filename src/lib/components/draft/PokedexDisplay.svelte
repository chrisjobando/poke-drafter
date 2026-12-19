<script lang="ts">
	import { applyAction, enhance, type SubmitFunction } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { Drawer, Notice } from '@chrisjobando/obando-ui/svelte';
	import { onDestroy, untrack } from 'svelte';
	import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
	import { capitalizeFirstLetter } from '#lib/utils.ts';
	import { createPokemonSelection, type DraftPick } from '../store/pokemonSelectionStore.svelte.ts';
	import PickIndicator from '../pokemon/PickIndicator.svelte';
	import PokemonInformationDisplay from '../pokemon/PokemonInformationDisplay.svelte';
	import PokemonSearch from './PokemonSearch.svelte';
	import type { PlayerCapture } from './PickCapture.svelte';
	import './pokedex.css';

	interface Props {
		active: boolean;
		resetKey?: string;
		preview?: IPokemonDetails;
		message?: string;
		names?: string[];
		drafted?: ReadonlyMap<string, DraftPick>;
		onpick?: (capture: PlayerCapture) => void;
		holdOpen?: boolean;
	}
	const {
		active,
		resetKey,
		preview,
		message,
		names,
		drafted,
		onpick,
		holdOpen = false
	}: Props = $props();
	const selection = createPokemonSelection(() => preview);
	let lookup = $state<AbortController>();
	let errorMessage = $derived(message);
	let drawer = $state(false);
	let narrow = $state(false);
	let drafting = $state(false);
	let lastReset = untrack(() => resetKey);

	function resize(width: number) {
		narrow = width < 700;
		if (!narrow) drawer = false;
	}

	function clearPreview() {
		lookup?.abort();
		lookup = undefined;
		selection.selectedPokemon = undefined;
		errorMessage = undefined;
	}

	onDestroy(() => lookup?.abort());

	$effect(() => {
		// Cancel stale lookups and close the phone dialog when the turn changes.
		if (!active || resetKey !== lastReset) {
			lastReset = resetKey;
			untrack(() => {
				drawer = false;
				selection.pokemonName = '';
				clearPreview();
			});
		}
	});

	type PreviewSubmit = SubmitFunction<{ selectedPokemon: IPokemonDetails }, { message: string }>;

	const submitPreview =
		(fromFamily: boolean): PreviewSubmit =>
		({ controller, cancel, formData }) => {
			if (!active || drafting) return cancel();
			if (fromFamily) {
				if (formData.get('pokemon_name') === selection.selectedPokemon?.name) return cancel();
				// Keep the family and the phone drawer in place while switching stages.
				lookup?.abort();
				errorMessage = undefined;
			} else {
				clearPreview();
			}
			lookup = controller;
			return async ({ result }) => {
				if (controller.signal.aborted) return;
				lookup = undefined;
				if (result.type === 'success' && result.data) {
					selection.selectedPokemon = result.data.selectedPokemon;
					if (!fromFamily) drawer = narrow;
				} else if (result.type === 'failure') {
					errorMessage = result.data?.message || 'Could not load this Pokémon.';
				} else {
					await applyAction(result);
				}
			};
		};

	const submitDraft: SubmitFunction<undefined, { message: string }> = ({ cancel, formElement }) => {
		const pokemon = selection.selectedPokemon;
		if (drafting || lookup || !active || !pokemon || drafted?.has(pokemon.name)) return cancel();
		// A Realtime insert can clear the preview before the form response arrives.
		const portrait = formElement
			.closest('.ob-stack')
			?.querySelector('.dex-portrait')
			?.getBoundingClientRect();
		drafting = true;
		errorMessage = undefined;
		return async ({ result }) => {
			try {
				if (result.type === 'success') {
					if (portrait && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
						onpick?.({ name: pokemon.name, portrait });
					}
					await refreshAll();
					drawer = false;
					selection.pokemonName = '';
					clearPreview();
				} else if (result.type === 'failure') {
					errorMessage = result.data?.message || 'Draft failed.';
				} else {
					await applyAction(result);
				}
			} finally {
				drafting = false;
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
			<PokemonInformationDisplay {pokemon} {drafted} disabled={drafting || !active} />
		</form>
		<div aria-live="polite">
			{#if errorMessage}<Notice kind="error">{errorMessage}</Notice>{/if}
			{#if pick && !lookup}
				<button type="button" disabled class="dex-taken" class:mine={pick.mine}>
					<PickIndicator {pick} full />
				</button>
			{:else}
				<form method="POST" action="?/draftPokemon" use:enhance={submitDraft}>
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

<section
	aria-label="Pokédex"
	class="dex"
	class:closed={!active && !holdOpen && !drafting}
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
					{#key resetKey}
						<PokemonSearch
							{selection}
							{names}
							{drafted}
							submit={submitPreview(false)}
							onclear={clearPreview}
							loading={!!lookup}
							disabled={drafting || !active}
						/>
					{/key}
					{#if narrow && errorMessage && !selection.selectedPokemon}
						<div class="rounded-lg bg-surface"><Notice kind="error">{errorMessage}</Notice></div>
					{:else if narrow}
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
							{#if selection.selectedPokemon}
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
	<Drawer title="Pokémon details" bind:open={drawer}>
		{#if narrow && selection.selectedPokemon}
			{@render details(selection.selectedPokemon)}
		{/if}
	</Drawer>
</section>
