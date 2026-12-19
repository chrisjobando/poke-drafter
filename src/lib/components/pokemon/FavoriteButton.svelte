<script lang="ts">
	import type { Favorites } from '../store/favorites.svelte.ts';

	interface Props {
		entry: { id: number; name: string };
		favorites: Favorites;
	}
	const { entry, favorites }: Props = $props();
	const saved = $derived(favorites.ids.includes(entry.id));
	let touched = $state(false);
</script>

<button
	type="button"
	class="dex-star"
	class:sparkle={touched && saved}
	aria-label={`Favorite ${entry.name}`}
	title={saved ? 'Remove from favorites' : 'Save to favorites'}
	aria-pressed={saved}
	onclick={() => {
		touched = true;
		favorites.toggle(entry.id);
	}}
>
	<svg
		aria-hidden="true"
		width="21"
		height="21"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-linejoin="round"
		stroke-width="1.8"
	>
		<path d="m12 2 3 6.4 7 1-5 5 .9 7-5.9-3.3-6 3.3 1-7-5-5 7-1z" />
	</svg>
</button>

<style>
	.dex-star {
		position: relative;
		display: grid;
		flex: none;
		place-items: center;
		width: 44px;
		height: 44px;
		cursor: pointer;
		border-radius: 9px;
		color: var(--ob-muted);
	}
	.dex-star:hover,
	.dex-star[aria-pressed='true'] {
		background: color-mix(in srgb, var(--draft-gold) 24%, transparent);
		color: light-dark(#814803, #ffda89);
	}
	.dex-star[aria-pressed='true'] svg {
		fill: var(--draft-gold);
	}
	@media (prefers-reduced-motion: no-preference) {
		.sparkle::after {
			content: '';
			pointer-events: none;
			position: absolute;
			width: 4px;
			height: 4px;
			border-radius: 50%;
			box-shadow:
				0 -15px #f6ad22,
				13px -7px #ffd56a,
				13px 7px #f6ad22,
				0 15px #ffd56a,
				-13px 7px #f6ad22,
				-13px -7px #ffd56a;
			animation: sparkle 380ms ease-out forwards;
		}
		@keyframes sparkle {
			from {
				transform: scale(0.5);
			}
			to {
				transform: scale(1.35) rotate(20deg);
				opacity: 0;
			}
		}
	}
</style>
