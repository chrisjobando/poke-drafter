<script module lang="ts">
	const marks: Record<string, string> = {
		Normal: 'M26 16a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-6 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
		Fire: 'M15 28C1 24 8 14 10 11q0 6 3 5c-2-6 4-8 3-13 12 10 13 21 2 25q5-5-1-11-6 6-2 11Z',
		Water: 'M16 3Q6 15 6 19a10 10 0 0 0 20 0Q26 15 16 3Zm-5 16q0 4 4 5',
		Electric: 'M18 3 6 19h9l-2 10 13-17h-9Z',
		Grass: 'M7 24C0 5 19 11 26 4q3 26-19 20Zm-2 4 15-15m-7 7v-5m0 5h6',
		Ice: 'M16 3v26M5 10l22 12M5 22l22-12M12 6l4 4 4-4m-8 20 4-4 4 4M5 15l5-2-1-5m14 16-1-5 5-2M5 17l5 2-1 5M23 8l-1 5 5 2',
		Fighting:
			'M6 18V9a3 3 0 0 1 5 0V7a3 3 0 0 1 5 0v1a3 3 0 0 1 5 0v2a3 3 0 0 1 5 0v9l-5 8H11Zm5-9v5m5-6v6m5-4v5H10l4 4h5',
		Poison: 'M12 4h8m-6 0v8L6 24q-1 3 3 3h14q4 0 3-3l-8-12V4M10 18h12m-7 4h1m4 1h1',
		Ground: 'M4 24 13 7l5 9 4-5 7 13ZM9 15l4 2 3-3M5 28h22',
		Flying: 'M5 26 9 12 28 5l-4 8-10 3 8-1-4 6-7 1Zm0 0 8-10',
		Psychic: 'M3 16Q16-2 29 16 16 34 3 16Zm18 0a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z',
		Bug: 'M8 18a8 10 0 1 1 16 0 8 10 0 1 1-16 0Zm0-3h16m-8 0v13M9 4l4 5m10-5-4 5M4 12l4 4m-5 4h5m-3 6 4-3m19-11-4 4m5 4h-5m3 6-4-3',
		Rock: 'M4 20 9 8l13-3 6 12-5 9H10ZM9 8l5 7 8-10m-8 10 9 11m-9-11-4 11',
		Ghost: 'M6 27V15a10 10 0 1 1 20 0v12l-5-4-5 4-5-4Zm6-13v3m8-3v3',
		Dragon: 'M6 26q13-2 8-10l-6 2-3-5 8-5 1-5 4 5 7-2-4 6q15 15-15 14Zm7-14h1',
		Dark: 'M23 6a12 12 0 1 0 4 16Q10 23 23 6Zm2 6v4m-2-2h4',
		Steel: 'M9 5h14l6 11-6 11H9L3 16Zm12 11a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z',
		Fairy: 'M15 4q1 11 10 12-9 1-10 12-1-11-10-12 9-1 10-12ZM24 4v6m-3-3h6M7 23v4m-2-2h4'
	};
</script>

<script lang="ts">
	import { typeColors } from './TypeBadges.svelte';

	interface Props {
		type: string;
	}
	const { type }: Props = $props();
</script>

<span class="emblem" style:--tone={typeColors[type]} aria-hidden="true">
	<svg
		viewBox="0 0 32 32"
		fill="none"
		stroke="currentColor"
		stroke-width="2.1"
		stroke-linecap="round"
		stroke-linejoin="round"
	>
		<path d={marks[type]} />
	</svg>
</span>

<style>
	.emblem {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		border-radius: 50%;
		color: white;
		background:
			radial-gradient(circle at 32% 16%, #ffffff80, transparent 36%),
			linear-gradient(150deg, var(--tone) 30%, color-mix(in srgb, var(--tone) 64%, #12182d));
		box-shadow:
			inset 0 2px #fff8,
			inset 0 -4px #11203b38,
			0 3px 6px #12182d24;
	}
	svg {
		width: 66%;
		filter: drop-shadow(0 1px 1px #10213f88);
	}
</style>
