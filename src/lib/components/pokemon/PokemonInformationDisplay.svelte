<script lang="ts">
	import { Accordion } from '@chrisjobando/obando-ui/svelte';
	import type { EvolutionStage, IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
	import { capitalizeFirstLetter } from '#lib/utils.ts';
	import type { Scouting } from '#lib/series/scouting.ts';
	import { effectiveness } from '#lib/typeChart.ts';
	import { reasons, type DexEntry } from '#lib/series/pokedex.ts';
	import type { Favorites } from '../store/favorites.svelte.ts';
	import FavoriteButton from './FavoriteButton.svelte';
	import type { DraftPick } from '../store/pokemonSelectionStore.svelte.ts';
	import PickIndicator from './PickIndicator.svelte';
	import PokemonPreview from './PokemonPreview.svelte';
	import TypeBadges from './TypeBadges.svelte';
	import TypeEmblem from './TypeEmblem.svelte';

	interface Props {
		pokemon: IPokemonDetails;
		drafted?: ReadonlyMap<string, DraftPick>;
		scouting?: Scouting;
		entry?: DexEntry;
		favorites: Favorites;
		inspecting?: boolean;
		disabled: boolean;
	}
	const { pokemon, drafted, scouting, entry, favorites, disabled, inspecting }: Props = $props();
	const evolutionSteps = $derived.by(() => {
		const family = pokemon.evolutionFamily ? [pokemon.evolutionFamily] : [];
		const steps = [];
		for (const parent of family) {
			for (const child of parent.next) {
				family.push(child);
				if (child.requirements?.length) {
					steps.push({ from: parent.name, to: child.name, methods: child.requirements });
				}
			}
		}
		return steps;
	});
	const stats = [
		['HP', 'hp'],
		['Attack', 'attack'],
		['Defense', 'defense'],
		['Sp. Atk', 'specialAttack'],
		['Sp. Def', 'specialDefense'],
		['Speed', 'speed']
	] as const;
</script>

{#snippet stage(entry: EvolutionStage, evolved = false)}
	{@const current = entry.name === pokemon.name}
	{@const label = capitalizeFirstLetter(entry.name)}
	{@const pick = drafted?.get(entry.name)}
	<span class="inline-flex items-center gap-1">
		{#if evolved}<span aria-hidden="true" class="text-muted">→</span>{/if}
		<button
			type="submit"
			name="pokemon_name"
			value={entry.name}
			aria-current={current ? 'step' : undefined}
			aria-disabled={current}
			{disabled}
		>
			{#if !current}<span class="sr-only">Preview </span>{/if}
			{label}
			{#if pick}<PickIndicator {pick} />{/if}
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
	<div class="dex-portrait">
		{#if inspecting && !pokemon.avatar_url && entry}
			<TypeEmblem type={entry.type[0]} />
		{:else}
			<PokemonPreview {pokemon} large />
		{/if}
	</div>
	<div class="min-w-0">
		<div class="mb-1 flex items-center justify-between">
			<h3 class="min-w-0 text-2xl">{entry?.name ?? capitalizeFirstLetter(pokemon.name)}</h3>
			{#if entry}<FavoriteButton {entry} {favorites} />{/if}
		</div>
		<TypeBadges types={pokemon.type} />
	</div>
	<dl class="ob-stack col-span-full text-sm">
		{#if inspecting && entry}
			<div class="dex-stats">
				<dt class="mb-1 flex justify-between font-semibold">
					Base stats <span>{entry.total} total</span>
				</dt>
				<dd>
					{#each stats as [label, stat] (stat)}
						<div
							class="stat"
							role="meter"
							aria-label={label}
							aria-valuemin="0"
							aria-valuemax="255"
							aria-valuenow={entry[stat]}
						>
							<span>{label}</span>
							<span class="track" aria-hidden="true">
								<span class="ob-meter-fill" style:--ob-meter-value={entry[stat] / 255}></span>
							</span>
							<strong>{entry[stat]}</strong>
						</div>
					{/each}
				</dd>
			</div>
		{/if}
		{#if entry && !entry.pick}
			{@const hints = reasons(entry, scouting)}
			<div>
				<dt class="font-medium text-muted">Draft fit · #{entry.id} · Gen {entry.generation}</dt>
				<dd>
					{#if hints.length === 1}
						{hints[0]}
					{:else}
						{#snippet draftReasons()}
							<ul class="ml-4 list-disc">
								{#each hints.slice(1) as hint (hint)}<li>{hint}</li>{/each}
							</ul>
						{/snippet}
						<Accordion items={[{ id: 'draft-fit', label: hints[0], content: draftReasons }]} />
					{/if}
				</dd>
			</div>
		{/if}
		{#each scouting?.types ?? [] as specialty (specialty)}
			<div>
				<dt class="mb-1 font-medium text-muted">Against {specialty} · type only</dt>
				<dd class="flex flex-wrap gap-x-3 gap-y-1">
					{#each pokemon.type as attack (attack)}
						<span>{attack} moves <strong>{effectiveness(attack, [specialty])}×</strong></span>
					{/each}
					<span>
						Incoming {specialty} <strong>{effectiveness(specialty, pokemon.type)}×</strong>
					</span>
				</dd>
			</div>
		{/each}
		{#if scouting?.team.length}
			<div>
				<dt class="sr-only">Team matchups</dt>
				<dd>
					{#snippet leaderMoves()}
						<table class="w-full text-left tabular-nums">
							<thead>
								<tr>
									<th>Opponent</th>{#each pokemon.type as type (type)}<th>{type}</th>{/each}
								</tr>
							</thead>
							<tbody>
								{#each scouting.team as opponent, i (i)}
									<tr class="border-t border-line/20">
										<td class="py-1 wrap-anywhere">{opponent.name}</td>
										{#each pokemon.type as attack (attack)}
											{@const value = effectiveness(attack, opponent.type)}
											<td class={{ 'font-bold': value > 1 || value === 0 }}>{value}×</td>
										{/each}
									</tr>
								{/each}
							</tbody>
						</table>
						<p class="text-xs text-muted">
							Type chart only. Abilities, items and actual moves can change the matchup.
						</p>
					{/snippet}
					<Accordion
						items={[{ id: 'leader-moves', label: 'Moves vs. leader’s team', content: leaderMoves }]}
					/>
				</dd>
			</div>
		{/if}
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
	{#if pokemon.abilities?.length || evolutionSteps.length}
		{#snippet abilityEvolutionDetails()}
			{#if pokemon.abilities?.length}
				<ul class="flex flex-wrap gap-x-3 gap-y-1">
					{#each pokemon.abilities as ability (ability.name)}
						<li>
							{ability.name}
							{#if ability.hidden}<strong>(Hidden)</strong>{/if}
						</li>
					{/each}
				</ul>
			{/if}
			{#if evolutionSteps.length}
				<dl class="mt-2 space-y-1">
					{#each evolutionSteps as step (step.to)}
						<div>
							<dt class="font-medium text-muted">
								{capitalizeFirstLetter(step.from)} → {capitalizeFirstLetter(step.to)}
							</dt>
							<dd>{step.methods.join(' or ')}</dd>
						</div>
					{/each}
				</dl>
			{/if}
		{/snippet}
		<div class="col-span-full min-w-0 text-sm wrap-anywhere">
			<Accordion
				items={[
					{
						id: 'ability-evolution',
						label: pokemon.abilities?.length
							? evolutionSteps.length
								? 'Abilities & evolution requirements'
								: 'Abilities'
							: 'Evolution requirements',
						content: abilityEvolutionDetails
					}
				]}
			/>
		</div>
	{/if}
</div>

<style>
	.stat {
		display: grid;
		grid-template-columns: 4rem 1fr 2rem;
		align-items: center;
		gap: 8px;
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
	}
	.stat strong {
		text-align: right;
	}
	.track {
		background: color-mix(in srgb, var(--ob-text) 12%, transparent);
		height: 8px;
		border-radius: 3px;
		overflow: hidden;
	}
	@media (forced-colors: active) {
		.track {
			border: 1px solid CanvasText;
		}
	}
</style>
