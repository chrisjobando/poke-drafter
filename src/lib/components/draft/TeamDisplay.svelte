<script lang="ts">
	import { TEAM_SIZE } from '#lib/constants.ts';
	import PokemonPreview from '../pokemon/PokemonPreview.svelte';

	// Interfaces
	import type { IPokemon } from '#lib/db/schema/DatabaseTypes.ts';

	interface ITeamDisplayProps {
		trainerPokemonData?: IPokemon[];
	}

	const { trainerPokemonData = [] }: ITeamDisplayProps = $props();
</script>

<div class="col-span-2 flex h-full items-center justify-center">
	<div class="flex flex-col gap-6">
		{#each { length: TEAM_SIZE }, slot (slot)}
			<PokemonPreview pokemon={trainerPokemonData[slot]} size="lg" />
		{/each}
	</div>
</div>
