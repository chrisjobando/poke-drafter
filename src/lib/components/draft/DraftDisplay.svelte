<script lang="ts">
	import { Heading, P } from 'flowbite-svelte';
	import { OtherTrainerDisplay } from '../trainers';
	// Interfaces
	import type { IDraft, IOtherTrainer } from '#lib/db/schema/DatabaseTypes.ts';

	interface IDraftDisplayProps {
		draftData: Pick<IDraft, 'active_trainer' | 'round_number'>;
		otherTrainerData?: IOtherTrainer[];
	}

	// Props
	const { draftData, otherTrainerData }: IDraftDisplayProps = $props();
</script>

<div class="col-span-2 h-full border-r border-black py-8">
	<Heading class="mb-8 ml-4" tag="h3">Round {draftData.round_number}</Heading>

	{#if otherTrainerData && otherTrainerData.length}
		{#each otherTrainerData as trainerData (trainerData.trainerData.id)}
			<OtherTrainerDisplay
				active={trainerData.trainerData.id === draftData.active_trainer}
				{trainerData}
			/>
		{/each}
	{:else}
		<P class="text-bold ml-4">No other trainers</P>
	{/if}
</div>
