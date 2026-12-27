<script lang="ts">
	import { Accordion, Table } from '@chrisjobando/obando-ui/svelte';
	import { analyzeTeam } from '#lib/typeChart.ts';
	import type { TeamPokemon } from '#lib/db/schema/DatabaseTypes.ts';
	import { TypeBadges, typeColors } from '../pokemon/index.ts';

	interface Props {
		name: string;
		team: TeamPokemon[];
	}

	const { name, team }: Props = $props();
	const rows = $derived(analyzeTeam(team));
	const items = $derived(rows.map((row) => ({ ...row, id: row.type })));
	const gaps = $derived(rows.filter((row) => row.exposed).map((row) => row.type));
	const covered = $derived(rows.filter((row) => row.coverage > 0).length);
	const label = $derived(
		`Team analysis for ${name}${team.length ? ` — ${covered}/${rows.length} types covered` : ''}`
	);
</script>

{#snippet typeCell(row: (typeof items)[number])}
	<span class="flex">
		<span class="type-badge" style:--type-color={typeColors[row.type]}>{row.type}</span>
	</span>
{/snippet}

{#snippet weakCell(row: (typeof items)[number])}
	<span class={row.exposed ? 'font-bold text-focus' : ''}>{row.weak}</span>
{/snippet}

{#snippet coverCell(row: (typeof items)[number])}
	<span class="font-semibold">{row.coverage}</span>
{/snippet}

{#snippet analysis()}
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
			<Table
				label={`Type matchups for ${name}`}
				{items}
				columns={[
					{ key: 'type', label: 'Type', cell: typeCell },
					{ key: 'weak', label: 'Weak', numeric: true, cell: weakCell },
					{ key: 'resistant', label: 'Resist', numeric: true },
					{ key: 'immune', label: 'Immune', numeric: true },
					{ key: 'coverage', label: 'Cover', numeric: true, cell: coverCell }
				]}
			/>
			<p class="text-muted">
				Weak, Resist and Immune count teammates against incoming attacks. Cover counts teammates
				whose own types hit a single-type opponent super effectively. Moves and abilities can change
				these matchups.
			</p>
		</div>
	{:else}
		<p class="text-sm text-muted">Type matchups appear after the first pick.</p>
	{/if}
{/snippet}

<div class="team-analysis mt-3">
	<Accordion items={[{ id: 'analysis', label, content: analysis }]} />
</div>
