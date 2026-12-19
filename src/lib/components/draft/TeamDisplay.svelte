<script lang="ts">
	import { TEAM_SIZE } from '#lib/constants.ts';
	import PokemonPreview from '../pokemon/PokemonPreview.svelte';

	import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';

	interface ITeamDisplayProps {
		name: string;
		team: Pick<IPokemonDetails, 'name' | 'avatar_url'>[];
		active: boolean;
	}

	const { name, team, active }: ITeamDisplayProps = $props();
</script>

<div class="min-w-0">
	<div class="mb-2 flex flex-wrap items-center justify-between gap-1">
		<h3 class="text-base">{name}</h3>
		<span class="text-sm text-muted">
			{#if active}<strong class="text-focus">Picking · </strong>{/if}{team.length}/{TEAM_SIZE}
		</span>
	</div>
	<ol class="grid grid-cols-3 gap-2" aria-label={`${name} team`}>
		{#each { length: TEAM_SIZE }, slot (slot)}
			{@const pokemon = team[slot]}
			<li
				class="flex min-h-16 flex-col items-center justify-center rounded-lg border border-line/30 bg-canvas text-xs"
			>
				{#if pokemon}
					<PokemonPreview {pokemon} />
					<span class="px-1 pb-1 text-center wrap-anywhere capitalize">{pokemon.name}</span>
				{:else}
					<span class="text-muted"><span class="sr-only">Empty slot </span>{slot + 1}</span>
				{/if}
			</li>
		{/each}
	</ol>
</div>
