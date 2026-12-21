<script lang="ts">
	import { sortLabels, type DexEntry } from '#lib/series/pokedex.ts';
	import { TypeBadges, TypeEmblem } from '../pokemon/index.ts';

	interface Props {
		entries: DexEntry[];
	}
	const { entries }: Props = $props();
	const rows = [
		['hp', 'HP'],
		['attack', sortLabels.attack],
		['defense', sortLabels.defense],
		['specialAttack', 'Sp. Atk'],
		['specialDefense', 'Sp. Def'],
		['speed', sortLabels.speed],
		['total', sortLabels.total],
		['matchup', sortLabels.matchup],
		['score', sortLabels.score]
	] as const;
</script>

<table
	class="comparison-table w-full table-fixed text-center text-sm wrap-anywhere tabular-nums"
	aria-label="Pokémon comparison"
>
	<thead>
		<tr>
			<th scope="col" class="w-[28%]">Pokémon</th>
			{#each entries as entry (entry.id)}
				<th scope="col">
					<span class="mx-auto mb-1 block size-10"><TypeEmblem type={entry.type[0]} /></span>
					{entry.name}
				</th>
			{/each}
		</tr>
	</thead>
	<tbody>
		<tr>
			<th scope="row">Type</th>
			{#each entries as entry (entry.id)}
				<td><TypeBadges types={entry.type} /></td>
			{/each}
		</tr>
		<tr>
			<th scope="row">Availability</th>
			{#each entries as { id, pick } (id)}
				<td>
					{#if !pick}
						Available
					{:else if pick.mine}
						{pick.gym ? 'Picked earlier' : 'On your team'}
					{:else}
						Taken by {pick.trainer}
					{/if}
				</td>
			{/each}
		</tr>
		{#each rows as [key, label] (key)}
			{@const values = entries.map((entry) => Number(entry[key].toFixed(2)))}
			<tr>
				<th scope="row">{label}</th>
				{#each values as value, i (entries[i].id)}
					<td class:higher={value > values[1 - i]}>{value}</td>
				{/each}
			</tr>
		{/each}
	</tbody>
</table>
