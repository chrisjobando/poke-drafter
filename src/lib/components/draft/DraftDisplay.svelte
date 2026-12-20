<script lang="ts">
	import type { TeamPokemon } from '#lib/db/schema/DatabaseTypes.ts';
	import type { Portrait } from '#lib/db/schema/PortraitSchema.ts';
	import TeamDisplay from './TeamDisplay.svelte';

	interface Props {
		activeTrainer: string | null;
		trainerName: string;
		portrait?: Portrait | null;
		trainerPokemonData: TeamPokemon[];
		otherTrainerData: {
			trainerData: { id: string; display_name: string; portrait?: Portrait | null };
			teamPokemonData: TeamPokemon[];
		}[];
		userActive: boolean;
		teamFull: boolean;
		paused?: boolean;
	}

	const {
		activeTrainer,
		trainerName,
		portrait,
		trainerPokemonData,
		otherTrainerData,
		userActive,
		teamFull,
		paused = false
	}: Props = $props();
</script>

<section class="grid gap-4" aria-labelledby="teams">
	<div class="ob-cluster justify-between">
		<h2 id="teams">Teams</h2>
		{#if paused}
			<p class="text-sm text-muted">Picks are paused.</p>
		{:else if !userActive && !teamFull}
			<p class="text-sm text-muted">The Pokédex opens when it’s your turn.</p>
		{/if}
	</div>
	<div class="grid items-start gap-5 @min-[64rem]/app:grid-cols-2">
		<TeamDisplay
			name={`${trainerName} (you)`}
			{portrait}
			team={trainerPokemonData}
			active={userActive}
		/>
		{#each otherTrainerData as { trainerData, teamPokemonData } (trainerData.id)}
			<TeamDisplay
				name={trainerData.display_name}
				portrait={trainerData.portrait}
				team={teamPokemonData}
				active={trainerData.id === activeTrainer}
			/>
		{/each}
	</div>
</section>
