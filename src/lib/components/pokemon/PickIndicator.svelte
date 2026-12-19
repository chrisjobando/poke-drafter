<script lang="ts">
	import type { DraftPick } from '../store/pokemonSelectionStore.svelte.ts';

	interface Props {
		pick: DraftPick;
		full?: boolean;
	}
	const { pick, full = false }: Props = $props();
</script>

<svg
	aria-hidden="true"
	width="16"
	height="16"
	class="inline-block shrink-0 align-middle"
	viewBox="0 0 20 20"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
>
	{#if pick.mine}
		<circle cx="10" cy="10" r="8" />
		<path d="m6 10 3 3 5-6" />
	{:else}
		<rect x="3.5" y="8" width="13" height="10" rx="2" />
		<path d="M6 8V6a4 4 0 0 1 8 0v2m-4 4v2" />
	{/if}
</svg>
<span class:sr-only={!full}>
	{pick.mine
		? pick.gym
			? 'You drafted this earlier'
			: 'On your team'
		: `Already drafted by ${pick.trainer}`}
	{#if full}
		<small class="block font-normal">
			{#if pick.gym}{pick.gym} ·
			{/if}
			{pick.round === undefined ? `Pick ${pick.pick}` : `Round ${pick.round} · Pick ${pick.pick}`}
		</small>
	{/if}
</span>
