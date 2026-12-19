<script lang="ts">
	import type { EvolutionStage, IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
	import { capitalizeFirstLetter } from '#lib/utils.ts';
	import PokemonPreview from './PokemonPreview.svelte';
	import TypeBadges from './TypeBadges.svelte';

	interface Props {
		pokemon: IPokemonDetails;
		disabled: boolean;
	}
	const { pokemon, disabled }: Props = $props();
</script>

{#snippet stage(entry: EvolutionStage, evolved = false)}
	{@const current = entry.name === pokemon.name}
	{@const label = capitalizeFirstLetter(entry.name)}
	<span class="inline-flex items-center gap-1">
		{#if evolved}<span aria-hidden="true" class="text-muted">→</span>{/if}
		<button
			type="submit"
			name="pokemon_name"
			value={entry.name}
			aria-current={current ? 'step' : undefined}
			aria-disabled={current}
			aria-label={current ? label : `Preview ${label}`}
			{disabled}
		>
			{label}
		</button>
	</span>
	{#if entry.next.length === 1}
		{@render stage(entry.next[0], true)}
	{:else if entry.next.length > 1}
		<div class="flex flex-[1_1_8rem] items-center gap-1">
			<span aria-hidden="true" class="text-muted">→</span>
			<ul class="flex flex-wrap gap-1">
				{#each entry.next as branch (branch.name)}
					<li class="flex flex-wrap items-center gap-1">{@render stage(branch)}</li>
				{/each}
			</ul>
		</div>
	{/if}
{/snippet}

<div class="dex-entry">
	<div class="dex-portrait"><PokemonPreview {pokemon} large /></div>
	<div class="min-w-0">
		<h3 class="mb-2 text-2xl">{capitalizeFirstLetter(pokemon.name)}</h3>
		<TypeBadges types={pokemon.type} />
	</div>
	<dl class="ob-stack col-span-full text-sm">
		<div>
			<dt class="mb-1 font-medium text-muted">
				{pokemon.weakness.length === 1 ? 'Weakness' : 'Weaknesses'}
			</dt>
			<dd><TypeBadges types={pokemon.weakness} /></dd>
		</div>
		{#if pokemon.evolutionFamily?.next.length}
			<div>
				<dt class="mb-1 font-medium text-muted">Evolution family</dt>
				<dd class="dex-family flex flex-wrap items-center gap-1">
					{@render stage(pokemon.evolutionFamily)}
				</dd>
			</div>
		{/if}
	</dl>
</div>
