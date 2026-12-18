<script lang="ts">
	import { TEAM_SIZE } from '#lib/constants.ts';
	import { PokemonPreview } from '../pokemon';
	// Interfaces
	import type { IOtherTrainer } from '#lib/db/schema/DatabaseTypes.ts';

	interface OtherTrainerDisplayProps {
		trainerData: IOtherTrainer;
		active?: boolean;
	}

	const { active, trainerData: trainerDataProp }: OtherTrainerDisplayProps = $props();

	const { trainerData, teamPokemonData = [] } = $derived(trainerDataProp);
</script>

<div
	class={[
		'box-border h-auto min-h-[80px] w-full px-4 py-2',
		{ 'bg-primary-600 text-white': active }
	]}
	aria-current={active ? 'step' : undefined}
>
	<p>
		{trainerData.display_name}
		{#if active}<span class="text-sm font-semibold">(picking)</span>{/if}
	</p>

	<div class="flex h-8 flex-wrap gap-1">
		{#each { length: TEAM_SIZE }, slot (slot)}
			<PokemonPreview pokemon={teamPokemonData[slot]} />
		{/each}
	</div>
</div>
