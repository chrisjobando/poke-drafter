<script lang="ts">
	import { resolve } from '$app/paths';
	import { Drawer } from '@chrisjobando/obando-ui/svelte';
	import { catalog } from '#lib/series/catalog.ts';
	import { gymTypes } from '#lib/typeChart.ts';
	import type { SeriesProgress } from '#lib/series/progress.ts';
	import type { Favorites } from '../store/favorites.svelte.ts';
	import { TrainerPortrait, TypeEmblem } from '../pokemon/index.ts';
	import GymBadge from './GymBadge.svelte';

	interface Props {
		seriesId: string;
		members: SeriesProgress['members'];
		gyms: SeriesProgress['gyms'];
		favorites: Favorites;
	}

	const { seriesId, members, gyms, favorites }: Props = $props();
	const ranked = $derived(gyms.some((gym) => gym.completed_at));
	let selected = $state<string>();
	let open = $state(false);
	let collectionOpen = $state(false);
	const trainer = $derived(members.find((member) => member.id === selected));
	const wins = $derived(
		gyms.filter((gym) => selected && gym.outcomes.get(selected) === 'win').reverse()
	);
	const specialties = $derived(new Set(wins.flatMap((gym) => gym.gym_types)));
</script>

<ol class="divide-y divide-line/30">
	{#each members as member (member.id)}
		<li>
			<button
				type="button"
				class="flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-lg py-3 text-left hover:bg-accent/5 focus-visible:outline-2 focus-visible:outline-focus"
				aria-haspopup="dialog"
				aria-label={`View ${member.name}’s trainer profile`}
				aria-describedby={ranked ? `record-${member.id}` : undefined}
				onclick={() => {
					selected = member.id;
					collectionOpen = false;
					open = true;
				}}
			>
				<TrainerPortrait portrait={member.portrait} />
				<span class="min-w-0 flex-1 wrap-anywhere">
					{#if ranked}<strong class="mr-1 text-focus">#{member.rank}</strong>{/if}
					<strong>{member.name}{member.you ? ' (you)' : ''}</strong>
					{#if member.host}<span class="ml-1 text-xs font-semibold text-focus">Host</span>{/if}
					{#if ranked}
						<span id={`record-${member.id}`} class="block text-sm text-muted tabular-nums">
							<span class="sr-only">Rank {member.rank}, {member.badges} badges. </span>
							{member.badges}W · {member.losses}L{member.pending
								? ` · ${member.pending} pending`
								: ''}
						</span>
					{/if}
				</span>
				{#if ranked}
					<strong class="shrink-0 text-sm">
						{member.badges}
						{member.badges === 1 ? 'badge' : 'badges'}
					</strong>
				{/if}
				<span aria-hidden="true" class="text-lg text-focus">→</span>
			</button>
		</li>
	{/each}
</ol>

<Drawer title="Trainer profile" bind:open>
	{#if trainer}
		{@const recorded = trainer.badges + trainer.losses}
		<div class="ob-stack min-w-0">
			<div class="flex items-center gap-3">
				<TrainerPortrait portrait={trainer.portrait} size={96} />
				<div class="min-w-0">
					<h2 class="wrap-anywhere">{trainer.name}{trainer.you ? ' (you)' : ''}</h2>
					<p class="text-sm text-muted">
						{trainer.host ? 'Series host' : 'Trainer'}{ranked ? ` · Rank #${trainer.rank}` : ''} · {trainer.picks}
						drafted
					</p>
				</div>
			</div>
			<dl class="grid grid-cols-4 gap-2 border-y border-line/30 py-3 text-sm tabular-nums">
				{#each [['Wins', trainer.badges], ['Losses', trainer.losses], ['Pending', trainer.pending], ['Win rate', recorded ? `${Math.round((100 * trainer.badges) / recorded)}%` : '—']] as [label, value] (label)}
					<div>
						<dt class="text-muted">{label}</dt>
						<dd class="font-heading text-xl font-bold">{value}</dd>
					</div>
				{/each}
			</dl>
			<div>
				<h3 class="mb-2">Badge case · {trainer.badges}</h3>
				{#if trainer.badges}
					<div class="ob-cluster">
						{#each wins as gym (gym.id)}
							<a
								href={resolve('/(app)/series/[seriesId]/gyms/[gymId]', { seriesId, gymId: gym.id })}
								title={gym.label}
								aria-label={`Gym ${gym.position}: ${gym.label}`}
								onclick={() => (open = false)}
							>
								<GymBadge position={gym.position} types={gym.gym_types} />
							</a>
						{/each}
					</div>
				{:else}
					<p class="text-sm text-muted">Wins against gym leaders earn badges here.</p>
				{/if}
			</div>
			<details bind:open={collectionOpen}>
				<summary class="cursor-pointer font-semibold">
					Specialty collection · {specialties.size}/{gymTypes.length}
				</summary>
				{#if collectionOpen}
					<p class="mt-1 text-sm text-muted">
						Win a gym to collect its specialties. Each type counts once in this series. Only gym
						badges count toward standings.
					</p>
					<ul class="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
						{#each gymTypes as type (type)}
							{@const collected = specialties.has(type)}
							<li class="grid justify-items-center gap-1 py-1">
								<span
									class="block size-8"
									class:grayscale={!collected}
									class:opacity-40={!collected}
								>
									<TypeEmblem {type} />
								</span>
								<span class:font-semibold={collected}>
									{#if collected}<span aria-hidden="true">✓ </span>{/if}{type}
									<span class="sr-only">{collected ? 'collected' : 'not collected'}</span>
								</span>
							</li>
						{/each}
					</ul>
				{/if}
			</details>
			{#if trainer.you}
				<details>
					<summary class="cursor-pointer font-semibold">
						Your favorites · {favorites.ids.length}
					</summary>
					<p class="mt-2 text-sm text-muted">Private to this browser.</p>
					<p class="text-sm wrap-anywhere">
						{favorites.ids.map((id) => catalog.get(id)?.name).join(', ') ||
							'Star Pokémon in the Pokédex to save them.'}
					</p>
				</details>
			{/if}
			<div>
				<h3 class="mb-2">Draft history</h3>
				{#each gyms as gym (gym.id)}
					{@const result = gym.outcomes.get(trainer.id)}
					<div class="border-t border-line/30 py-3">
						<div class="ob-cluster justify-between">
							<a
								class="min-w-0 wrap-anywhere"
								href={resolve('/(app)/series/[seriesId]/gyms/[gymId]', { seriesId, gymId: gym.id })}
								onclick={() => (open = false)}
							>
								Gym {gym.position} · {gym.label}
							</a>
							<span class="text-sm font-semibold capitalize">
								{gym.completed_at ? (result ?? 'pending') : gym.paused ? 'Paused' : 'Drafting'}
							</span>
						</div>
						<p class="mt-1 text-sm text-muted">
							{gym.teams.get(trainer.id)?.join(' · ') ?? 'No picks yet.'}
						</p>
					</div>
				{:else}
					<p class="text-sm text-muted">Teams will appear when the first draft starts.</p>
				{/each}
			</div>
		</div>
	{/if}
</Drawer>
