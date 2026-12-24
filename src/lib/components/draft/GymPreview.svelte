<script lang="ts">
	import { Accordion } from '@chrisjobando/obando-ui/svelte';
	import type { Scouting } from '#lib/series/scouting.ts';
	import { getWeaknesses } from '#lib/typeChart.ts';
	import { capitalizeFirstLetter } from '#lib/utils.ts';
	import { TypeBadges } from '../pokemon/index.ts';

	interface Props {
		preview?: Scouting & { label: string };
		position: number;
	}

	const { preview, position }: Props = $props();
</script>

<div class="ob-stack" aria-live="polite">
	<div>
		<p class="mb-1 text-sm font-semibold text-muted">Gym {position} · Host preview</p>
		<div class="ob-cluster">
			<h2 class="wrap-anywhere">{preview?.label || 'Upcoming gym'}</h2>
			{#if preview?.types.length}<TypeBadges types={preview.types} />{/if}
		</div>
	</div>
	{#if preview?.leader || preview?.levelCap}
		<div class="ob-cluster wrap-anywhere">
			{#if preview.leader}<span>Leader: <strong>{preview.leader}</strong></span>{/if}
			{#if preview.levelCap}<span>Level cap: <strong>{preview.levelCap}</strong></span>{/if}
		</div>
	{/if}
	{#if preview?.team.length}
		<div>
			<h3 class="mb-1 text-sm font-semibold text-muted">Leader’s team · Select for weaknesses</h3>
			{#each preview.team as opponent, i (i)}
				{#snippet opponentSummary()}
					<span class="inline-flex flex-wrap items-center gap-2">
						<strong>{opponent.name}</strong>
						<TypeBadges types={opponent.type} />
					</span>
				{/snippet}
				{#snippet opponentWeaknesses()}
					<div class="ob-cluster pb-3">
						Weak to
						<TypeBadges types={getWeaknesses(opponent.type).map(capitalizeFirstLetter)} />
					</div>
				{/snippet}
				<div class="text-sm">
					<Accordion
						items={[
							{
								id: `opponent-${i}`,
								label: `${opponent.name} · ${opponent.type.join(', ')} · Weaknesses`,
								summary: opponentSummary,
								content: opponentWeaknesses
							}
						]}
					/>
				</div>
			{/each}
		</div>
	{:else}
		<p class="text-muted">
			{preview?.label || preview?.types.length || preview?.leader || preview?.levelCap
				? 'No opponents listed yet.'
				: 'Waiting for the host to set up this gym. You can scout picks below.'}
		</p>
	{/if}
</div>
