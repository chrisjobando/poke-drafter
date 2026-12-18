<script lang="ts">
	// Components
	import { Heading, Li, List, P } from 'flowbite-svelte';
	import PokemonPreview from './PokemonPreview.svelte';
	// Utils
	import { capitalizeFirstLetter } from '#lib/utils.ts';
	// Interfaces
	import type { IPokemonSelection } from '../store/pokemonSelectionStore.svelte';

	interface IPokemonInformationDisplayProps {
		pokemonSelection: Pick<IPokemonSelection, 'selectedPokemon'>;
	}

	const { pokemonSelection }: IPokemonInformationDisplayProps = $props();
</script>

{#if pokemonSelection.selectedPokemon}
	<div class="mt-8 flex flex-col">
		<Heading tag="h2" class="text-center">
			{capitalizeFirstLetter(pokemonSelection.selectedPokemon.name)}
		</Heading>

		<div class="mt-4 flex justify-center">
			<PokemonPreview pokemon={pokemonSelection.selectedPokemon} size="xl" />

			<div class="ml-16">
				<P>
					<span class="text-xl font-bold">
						{pokemonSelection.selectedPokemon.type.length > 1 ? 'Types' : 'Type'}:
					</span>
					{pokemonSelection.selectedPokemon.type.join(', ') || 'None'}
				</P>

				<P>
					<span class="text-xl font-bold">
						{pokemonSelection.selectedPokemon.weakness.length > 1 ? 'Weaknesses' : 'Weakness'}:
					</span>
					{pokemonSelection.selectedPokemon.weakness.join(', ') || 'None'}
				</P>

				{#if pokemonSelection.selectedPokemon.evolution_chain.length}
					<span class="text-xl font-bold">Evolutions:</span>
					<List tag="ul" class="space-y-1">
						{#each pokemonSelection.selectedPokemon.evolution_chain as evolutionPokemon (evolutionPokemon)}
							<Li
								class={evolutionPokemon === pokemonSelection.selectedPokemon.name
									? 'font-bold'
									: undefined}
							>
								{capitalizeFirstLetter(evolutionPokemon)}
							</Li>
						{/each}
					</List>
				{/if}
			</div>
		</div>
	</div>
{/if}
