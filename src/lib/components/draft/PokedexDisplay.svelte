<script lang="ts">
	import { applyAction, enhance, type SubmitFunction } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { Button, Drawer, Notice } from '@chrisjobando/obando-ui/svelte';
	import { onDestroy } from 'svelte';
	import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
	import { capitalizeFirstLetter } from '#lib/utils.ts';
	import { createPokemonSelection } from '../store/pokemonSelectionStore.svelte.ts';
	import PokemonInformationDisplay from '../pokemon/PokemonInformationDisplay.svelte';
	import PokemonSearch from './PokemonSearch.svelte';

	interface Props {
		preview?: IPokemonDetails;
		message?: string;
		names?: string[];
	}
	const { preview, message, names }: Props = $props();
	const selection = createPokemonSelection(() => preview);
	let lookup = $state<AbortController>();
	let errorMessage = $derived(message);
	let drawer = $state(false);
	let narrow = $state(false);
	let drafting = $state(false);

	function resize(width: number) {
		narrow = width < 600;
		if (!narrow) drawer = false;
	}

	function clearPreview() {
		lookup?.abort();
		lookup = undefined;
		selection.selectedPokemon = undefined;
		errorMessage = undefined;
	}

	onDestroy(() => lookup?.abort());

	const submitPreview: SubmitFunction<
		{ selectedPokemon: IPokemonDetails },
		{ message: string }
	> = ({ controller }) => {
		clearPreview();
		lookup = controller;
		return async ({ result }) => {
			if (controller.signal.aborted) return;
			lookup = undefined;
			if (result.type === 'success' && result.data) {
				selection.selectedPokemon = result.data.selectedPokemon;
				drawer = narrow;
			} else if (result.type === 'failure') {
				errorMessage = result.data?.message || 'Could not load this Pokémon.';
			} else {
				await applyAction(result);
			}
		};
	};

	const submitDraft: SubmitFunction<undefined, { message: string }> = ({ cancel }) => {
		if (drafting) return cancel();
		drafting = true;
		errorMessage = undefined;
		return async ({ result }) => {
			try {
				if (result.type === 'success') {
					// Let the new turn replace the picker before closing any remaining drawer.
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
	<div class="ob-stack">
		<PokemonInformationDisplay {pokemon} />
		{#if errorMessage}<Notice kind="error">{errorMessage}</Notice>{/if}
		<form method="POST" action="?/draftPokemon" use:enhance={submitDraft}>
			<input type="hidden" name="pokemon_name" value={pokemon.name} />
			<Button class="w-full" type="submit" busy={drafting}>
				{drafting ? 'Drafting…' : `Draft ${capitalizeFirstLetter(pokemon.name)}`}
			</Button>
		</form>
	</div>
{/snippet}

<section aria-label="Pokédex" class="ob-layout" bind:clientWidth={null, resize}>
	<div class="ob-split">
		<div class="ob-stack ob-surface">
			<h2>Pokédex</h2>
			<PokemonSearch
				{selection}
				{names}
				submit={submitPreview}
				onclear={clearPreview}
				loading={!!lookup}
				disabled={drafting}
			/>
			{#if lookup}
				<Notice kind="loading">Looking up {selection.pokemonName}…</Notice>
			{:else if selection.selectedPokemon}
				<div class="ob-drawer-trigger">
					<Button onclick={() => (drawer = true)}>
						Review {capitalizeFirstLetter(selection.selectedPokemon.name)}
					</Button>
				</div>
			{:else if errorMessage}
				<Notice kind="error">{errorMessage}</Notice>
			{/if}
		</div>
		{#if !narrow}
			<section class="ob-surface ob-stack" aria-label="Pokémon details">
				{#if selection.selectedPokemon}
					{@render details(selection.selectedPokemon)}
				{:else}
					<h2>Preview</h2>
					<p class="text-muted">
						Choose a Pokémon to see its types, weaknesses and evolution family before drafting.
					</p>
				{/if}
			</section>
		{/if}
	</div>
	<Drawer title="Pokémon details" bind:open={drawer}>
		{#if narrow && selection.selectedPokemon}
			{@render details(selection.selectedPokemon)}
		{/if}
	</Drawer>
</section>
