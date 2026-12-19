<script lang="ts">
	import { TEAM_SIZE } from '#lib/constants.ts';
	import { PokemonPreview, TypeBadges } from '../pokemon/index.ts';
	import type { TeamPokemon } from '#lib/db/schema/DatabaseTypes.ts';
	import './party.css';

	interface ITeamDisplayProps {
		name: string;
		team: TeamPokemon[];
		active: boolean;
	}

	const { name, team, active }: ITeamDisplayProps = $props();
</script>

<div class="party ob-surface" class:active>
	<div class="flex flex-wrap items-center gap-2">
		<h3 class="mr-auto text-lg">{name}</h3>
		{#if active}<strong class="text-sm text-focus">Picking</strong>{/if}
		<span class="text-sm text-muted tabular-nums">{team.length}/{TEAM_SIZE}</span>
	</div>
	<ol aria-label={`${name} team`}>
		{#each { length: TEAM_SIZE }, slot (slot)}
			{@const pokemon = team[slot]}
			<li
				data-pick={pokemon?.name}
				class:vacant={!pokemon}
				class:next={active && slot === team.length}
			>
				{#if pokemon}
					<div class="party-icon"><PokemonPreview {pokemon} /></div>
					<div class="min-w-0">
						<strong class="block wrap-anywhere capitalize">{pokemon.name}</strong>
						<TypeBadges types={pokemon.type} />
					</div>
				{:else}
					<span class="party-icon">0{slot + 1}</span>
					<span class:sr-only={!active || slot !== team.length}>
						{active && slot === team.length ? 'Next pick' : 'Empty slot'}
					</span>
				{/if}
			</li>
		{/each}
	</ol>
</div>
