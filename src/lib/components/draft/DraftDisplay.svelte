<script lang="ts">
	import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
	import TeamDisplay from './TeamDisplay.svelte';

	interface Props {
		activeTrainer: string | null;
		trainerName: string;
		trainerPokemonData: Pick<IPokemonDetails, 'name' | 'avatar_url'>[];
		otherTrainerData: {
			trainerData: { id: string; display_name: string };
			teamPokemonData: Pick<IPokemonDetails, 'name' | 'avatar_url'>[];
		}[];
		userActive: boolean;
		teamFull: boolean;
	}

	const {
		activeTrainer,
		trainerName,
		trainerPokemonData,
		otherTrainerData,
		userActive,
		teamFull
	}: Props = $props();
</script>

<section class="ob-surface ob-stack" aria-labelledby="teams">
	<h2 id="teams">Teams</h2>
	{#if !userActive}
		<p class="text-muted">
			{teamFull
				? 'All six slots are filled. You can still follow the other teams here.'
				: 'The Pokédex will open here when it’s your turn.'}
		</p>
	{/if}
	<div
		class={[
			'grid gap-5 sm:grid-cols-2 lg:grid-cols-3',
			otherTrainerData.length >= 3 && 'xl:grid-cols-4'
		]}
	>
		<TeamDisplay name={`${trainerName} (you)`} team={trainerPokemonData} active={userActive} />
		{#each otherTrainerData as { trainerData, teamPokemonData } (trainerData.id)}
			<TeamDisplay
				name={trainerData.display_name}
				team={teamPokemonData}
				active={trainerData.id === activeTrainer}
			/>
		{:else}
			<p class="text-sm text-muted">No other trainers</p>
		{/each}
	</div>
</section>
