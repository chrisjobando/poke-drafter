<script lang="ts">
	import { resolve } from '$app/paths';
	import { Accordion, Drawer } from '@chrisjobando/obando-ui/svelte';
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
	let collectionOpen = $state<string>();
	const trainer = $derived(members.find((member) => member.id === selected));
	const wins = $derived(
		gyms.filter((gym) => selected && gym.outcomes.get(selected) === 'win').reverse()
	);
	const specialties = $derived(new Set(wins.flatMap((gym) => gym.gym_types)));

	function lightDismiss(wrapper: HTMLDivElement) {
		const dialog = wrapper.querySelector('dialog');
		if (!dialog) return;

		// Public Drawer has no closedby prop, so adapt its native dialog locally.
		const previous = dialog.getAttribute('closedby');
		dialog.setAttribute('closedby', 'any');

		return () => {
			if (previous === null) dialog.removeAttribute('closedby');
			else dialog.setAttribute('closedby', previous);
		};
	}
</script>

<ol class="divide-y divide-line/30">
	{#each members as member (member.id)}
		<li>
			<button
				type="button"
				class="flex min-h-20 w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-accent/5 focus-visible:outline-2 focus-visible:outline-focus"
				aria-haspopup="dialog"
				aria-label={`View ${member.name}’s trainer profile`}
				aria-describedby={ranked ? `record-${member.id}` : undefined}
				onclick={() => {
					selected = member.id;
					collectionOpen = undefined;
					open = true;
				}}
			>
				<TrainerPortrait portrait={member.portrait} size={56} />
				<span class="grid min-w-0 flex-1 gap-1 wrap-anywhere">
					<span class="font-heading text-base leading-snug font-semibold">
						{#if ranked}
							<span class="mr-1 text-sm text-muted tabular-nums">#{member.rank}</span>
						{/if}
						{member.name}
					</span>
					<span class="text-xs text-muted">
						{member.host ? 'Series host' : 'Trainer'}{member.you ? ' · You' : ''}
					</span>
					{#if ranked}
						<span id={`record-${member.id}`} class="text-xs text-muted tabular-nums">
							<span class="sr-only">Rank {member.rank}, {member.badges} badges. </span>
							{member.badges}W · {member.losses}L{member.pending
								? ` · ${member.pending} pending`
								: ''}
						</span>
					{/if}
				</span>
				{#if ranked}
					<span class="grid shrink-0 gap-0.5 text-right">
						<strong
							class={[
								'font-heading text-xl leading-none tabular-nums',
								{ 'text-focus': member.badges > 0, 'text-muted': member.badges === 0 }
							]}
						>
							{member.badges}
						</strong>
						<span class="text-xs text-muted">{member.badges === 1 ? 'badge' : 'badges'}</span>
					</span>
				{/if}
				<svg
					aria-hidden="true"
					class="size-4 shrink-0 text-muted"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.75"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path d="m9 6 6 6-6 6" />
				</svg>
			</button>
		</li>
	{/each}
</ol>

<div class="contents" {@attach lightDismiss}>
	<Drawer title="Trainer profile" bind:open>
		{#if trainer}
			{@const recorded = trainer.badges + trainer.losses}
			<div class="ob-stack @container min-w-0">
				<div class="flex items-center gap-4 pb-2">
					<TrainerPortrait portrait={trainer.portrait} size={64} />
					<div class="min-w-0">
						<h3 class="text-xl wrap-anywhere">{trainer.name}</h3>
						<p class="mt-1 text-sm text-muted">
							{trainer.host ? 'Series host' : 'Trainer'}{trainer.you ? ' · You' : ''}
						</p>
						<p class="mt-1 text-xs text-muted tabular-nums">
							{ranked ? `Rank #${trainer.rank} · ` : ''}{trainer.picks} drafted
						</p>
					</div>
				</div>
				<dl
					class="grid grid-cols-2 gap-x-3 gap-y-4 border-y border-line/30 py-4 text-sm tabular-nums @min-[22rem]:grid-cols-4"
				>
					{#each [['Wins', trainer.badges], ['Losses', trainer.losses], ['Pending', trainer.pending], ['Win rate', recorded ? `${Math.round((100 * trainer.badges) / recorded)}%` : '—']] as [label, value] (label)}
						<div>
							<dt class="text-xs text-muted">{label}</dt>
							<dd class="mt-1 font-heading text-2xl leading-none font-semibold">{value}</dd>
						</div>
					{/each}
				</dl>
				<div>
					<div class="ob-cluster mb-3 justify-between">
						<h3>Badge case · {trainer.badges}</h3>
					</div>
					{#if trainer.badges}
						<div class="ob-cluster">
							{#each wins as gym (gym.id)}
								<a
									href={resolve('/(app)/series/[seriesId]/gyms/[gymId]', {
										seriesId,
										gymId: gym.id
									})}
									title={gym.label}
									aria-label={`Gym ${gym.position}: ${gym.label}`}
									class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-accent/5"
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
				{#snippet collectionSummary()}
					Specialty collection · <span class="ml-1 text-xs font-normal text-muted tabular-nums">
						{specialties.size}/{gymTypes.length}
					</span>
				{/snippet}
				{#snippet specialtyCollection()}
					{#if collectionOpen === 'specialty-collection'}
						<p class="mt-1 text-sm text-muted">
							Win a gym to collect its specialties. Each type counts once in this series. Only gym
							badges count toward standings.
						</p>
						<ul
							class="mt-3 grid grid-cols-3 gap-x-2 gap-y-3 text-center text-xs @min-[22rem]:grid-cols-4"
						>
							{#each gymTypes as type (type)}
								{@const collected = specialties.has(type)}
								<li class="grid justify-items-center gap-1 py-1">
									<span
										class={['block size-8', { grayscale: !collected, 'opacity-40': !collected }]}
									>
										<TypeEmblem {type} />
									</span>
									<span class={{ 'font-semibold': collected }}>
										{#if collected}<span aria-hidden="true">✓ </span>{/if}{type}
										<span class="sr-only">{collected ? 'collected' : 'not collected'}</span>
									</span>
								</li>
							{/each}
						</ul>
					{/if}
				{/snippet}
				<Accordion
					bind:open={collectionOpen}
					items={[
						{
							id: 'specialty-collection',
							label: `Specialty collection · ${specialties.size}/${gymTypes.length}`,
							summary: collectionSummary,
							content: specialtyCollection
						}
					]}
				/>
				{#if trainer.you}
					{#snippet favoritesSummary()}
						Your favorites <span class="ml-1 text-xs font-normal text-muted tabular-nums">
							{favorites.ids.length}
						</span>
					{/snippet}
					{#snippet trainerFavorites()}
						<p class="mt-2 text-sm text-muted">Private to this browser.</p>
						<p class="text-sm wrap-anywhere">
							{favorites.ids.map((id) => catalog.get(id)?.name).join(', ') ||
								'Star Pokémon in the Pokédex to save them.'}
						</p>
					{/snippet}
					<Accordion
						items={[
							{
								id: 'your-favorites',
								label: `Your favorites · ${favorites.ids.length}`,
								summary: favoritesSummary,
								content: trainerFavorites
							}
						]}
					/>
				{/if}
				<div>
					<h3 class="mb-3">Draft history</h3>
					<ul class="divide-y divide-line/30">
						{#each gyms as gym (gym.id)}
							{@const result = gym.outcomes.get(trainer.id)}
							<li class="py-3 first:pt-0">
								<div class="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
									<a
										class="min-w-0 text-sm wrap-anywhere"
										href={resolve('/(app)/series/[seriesId]/gyms/[gymId]', {
											seriesId,
											gymId: gym.id
										})}
										onclick={() => (open = false)}
									>
										Gym {gym.position} · {gym.label}
									</a>
									<span class="text-xs font-semibold text-muted capitalize">
										{gym.completed_at ? (result ?? 'pending') : gym.paused ? 'Paused' : 'Drafting'}
									</span>
								</div>
								<p class="mt-2 text-sm wrap-anywhere text-muted">
									{gym.teams.get(trainer.id)?.join(' · ') ?? 'No picks yet.'}
								</p>
							</li>
						{:else}
							<li class="text-sm text-muted">Teams will appear when the first draft starts.</li>
						{/each}
					</ul>
				</div>
			</div>
		{/if}
	</Drawer>
</div>
