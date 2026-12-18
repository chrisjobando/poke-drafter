<script lang="ts">
	// Forms
	import { applyAction, enhance } from '$app/forms';
	// Components
	import { Button, Heading, Spinner } from 'flowbite-svelte';
	import PokemonInformationDisplay from '../pokemon/PokemonInformationDisplay.svelte';
	import PokemonSearch from './PokemonSearch.svelte';
	// Interfaces
	import type { IPokemonSelection } from '../store/pokemonSelectionStore.svelte';

	interface IPokedexDisplayProps {
		userActive: boolean;
		pokemonSelection: IPokemonSelection;
		/** Who is picking, when it's another trainer */
		activeTrainerName?: string;
	}

	const { activeTrainerName, pokemonSelection, userActive }: IPokedexDisplayProps = $props();

	// Tied to the Pokémon it was reported for, so it disappears when the selection changes
	let draftError = $state<{ pokemonName: string; message: string }>();
</script>

{#if userActive}
	<div class="col-span-6 flex h-full flex-col justify-center">
		<div
			class="flex h-[200px] w-full items-center justify-center rounded-t-3xl border-2 border-black bg-primary-700"
		></div>
		<div class="h-[400px] w-full border-x-2 border-black bg-cyan-400 px-12 py-6">
			<PokemonSearch {pokemonSelection} />
			<PokemonInformationDisplay {pokemonSelection} />
		</div>
		<div
			class="flex h-[200px] w-full items-center justify-center rounded-b-3xl border-2 border-black bg-primary-700"
		>
			{#if pokemonSelection.selectedPokemon}
				<form
					action="?/draftPokemon"
					class="flex flex-col items-center gap-3"
					method="POST"
					use:enhance={({ formData }) => {
						const pokemon = pokemonSelection.selectedPokemon;
						formData.set('pokemon_name', pokemon?.name ?? '');
						draftError = undefined;

						return async ({ result }) => {
							if (result.type === 'success') {
								pokemonSelection.pokemonName = '';
								pokemonSelection.selectedPokemon = undefined;
							} else if (result.type === 'failure') {
								const message = result.data?.message;
								draftError = {
									pokemonName: pokemon?.name ?? '',
									message: typeof message === 'string' && message ? message : 'Draft failed.'
								};
							} else {
								await applyAction(result);
							}
						};
					}}
				>
					<Button color="dark" pill size="xl" type="submit">DRAFT</Button>

					{#if draftError && draftError.pokemonName === pokemonSelection.selectedPokemon.name}
						<p class="font-semibold text-white" role="alert">{draftError.message}</p>
					{/if}
				</form>
			{/if}
		</div>
	</div>
{:else}
	<div class="col-span-6 flex h-full flex-col justify-center">
		<div
			class="flex h-[200px] w-full items-center justify-center rounded-t-3xl border-2 border-black bg-primary-700"
		>
			<Spinner class="me-3 fill-white" size="8" />
			<Heading class="w-min whitespace-nowrap text-white" tag="h2">
				{activeTrainerName ? `Waiting for ${activeTrainerName}...` : 'Waiting for the next turn...'}
			</Heading>
		</div>
		<div
			class="h-[200px] w-full rounded-b-3xl border-x-2 border-b-2 border-black bg-primary-700"
		></div>
	</div>
{/if}
