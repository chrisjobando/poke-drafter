<script lang="ts">
	import { analyzeTeam } from '#lib/typeChart.ts';
	import type { TeamPokemon } from '#lib/db/schema/DatabaseTypes.ts';
	import { TypeBadges, typeColors } from '../pokemon/index.ts';

	interface Props {
		name: string;
		team: TeamPokemon[];
	}

	const { name, team }: Props = $props();
	const rows = $derived(analyzeTeam(team));
	const gaps = $derived(rows.filter((row) => row.exposed).map((row) => row.type));
	const covered = $derived(rows.filter((row) => row.coverage > 0).length);
</script>

<details class="mt-3 border-t border-line/30 pt-1">
	<summary class="cursor-pointer py-2 font-semibold">
		Team analysis<span class="sr-only"> for {name}</span>
		{#if team.length}
			<span class="ml-1 text-sm font-normal text-muted tabular-nums">
				{covered}/{rows.length} types covered
			</span>
		{/if}
	</summary>
	{#if team.length}
		<div class="grid gap-3 pt-1 text-sm">
			<div>
				<h4 class="mb-1 font-semibold">Unprotected weaknesses</h4>
				{#if gaps.length}
					<TypeBadges types={gaps} />
					<p class="mt-1 text-muted">
						At least one teammate is weak to these types, and none resist or are immune.
					</p>
				{:else}
					<p class="text-muted">Every weakness has a teammate who resists or is immune.</p>
				{/if}
			</div>
			<div class="overflow-x-auto">
				<table class="w-full text-center tabular-nums">
					<caption class="sr-only">Type matchups for {name}</caption>
					<thead>
						<tr class="text-xs text-muted [&>th+th]:px-0.5">
							<th scope="col" class="text-left">Type</th>
							<th scope="col">Weak</th>
							<th scope="col">Resist</th>
							<th scope="col">Immune</th>
							<th scope="col">Cover</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as row (row.type)}
							<tr class="border-t border-line/20">
								<th scope="row" class="py-1 text-left">
									<span class="flex">
										<span class="type-badge" style:--type-color={typeColors[row.type]}>
											{row.type}
										</span>
									</span>
								</th>
								<td class={row.exposed ? 'font-bold text-focus' : ''}>{row.weak}</td>
								<td>{row.resistant}</td>
								<td>{row.immune}</td>
								<td class="font-semibold">{row.coverage}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="text-muted">
				Weak, Resist and Immune count teammates against incoming attacks. Cover counts teammates
				whose own types hit a single-type opponent super effectively. Moves and abilities can change
				these matchups.
			</p>
		</div>
	{:else}
		<p class="text-sm text-muted">Type matchups appear after the first pick.</p>
	{/if}
</details>
