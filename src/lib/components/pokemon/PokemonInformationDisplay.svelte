<script lang="ts">
	import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
	import { capitalizeFirstLetter } from '#lib/utils.ts';
	import PokemonPreview from './PokemonPreview.svelte';

	interface Props {
		pokemon: IPokemonDetails;
	}
	const { pokemon }: Props = $props();

	const typeColors: Record<string, string> = {
		Normal: '#968e85',
		Fire: '#ed592f',
		Water: '#3884dd',
		Electric: '#e3ac10',
		Grass: '#389d56',
		Ice: '#55baca',
		Fighting: '#b42c42',
		Poison: '#a055ba',
		Ground: '#bd753e',
		Flying: '#8592ee',
		Psychic: '#f25493',
		Bug: '#89a425',
		Rock: '#a78d47',
		Ghost: '#7250a5',
		Dragon: '#4b5ad5',
		Dark: '#665460',
		Steel: '#72889f',
		Fairy: '#dd73b4'
	};
</script>

{#snippet badges(types: string[])}
	<dd class="flex flex-wrap gap-1">
		{#each types as type (type)}
			<span class="type-badge" style:--type-color={typeColors[type]}>{type}</span>
		{:else}
			None
		{/each}
	</dd>
{/snippet}

<div class="ob-stack">
	<div class="flex min-h-36 items-center justify-center rounded-xl bg-accent/10">
		<PokemonPreview {pokemon} large />
	</div>
	<h3 class="text-2xl">{capitalizeFirstLetter(pokemon.name)}</h3>
	<dl class="ob-stack text-sm">
		<div>
			<dt class="mb-1 font-medium text-muted">{pokemon.type.length === 1 ? 'Type' : 'Types'}</dt>
			{@render badges(pokemon.type)}
		</div>
		<div>
			<dt class="mb-1 font-medium text-muted">
				{pokemon.weakness.length === 1 ? 'Weakness' : 'Weaknesses'}
			</dt>
			{@render badges(pokemon.weakness)}
		</div>
		{#if pokemon.evolution_chain.length > 1}
			<div>
				<dt class="font-medium text-muted">Evolution family</dt>
				<dd>{pokemon.evolution_chain.map(capitalizeFirstLetter).join(', ')}</dd>
			</div>
		{/if}
	</dl>
</div>
