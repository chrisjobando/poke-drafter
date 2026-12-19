<script lang="ts">
	import { typeColors } from '../pokemon/index.ts';

	interface Props {
		position: number;
		types: string[];
	}

	const { position, types }: Props = $props();
	const primary = $derived(typeColors[types[0]] ?? 'var(--draft-gold)');
</script>

<svg
	role="img"
	aria-label={`Gym ${position} badge`}
	viewBox="0 0 40 44"
	width="36"
	height="40"
	class="shrink-0"
>
	<path
		d="M20 2 37 9V23Q36 34 20 42 4 34 3 23V9Z"
		fill="var(--draft-gold)"
		stroke="#653c17"
		stroke-width="2"
	/>
	<path d="M20 6 33 12V23Q32 31 20 37 8 31 7 23V12Z" fill={primary} />
	<path d="M20 6 33 12V23Q32 31 20 37Z" fill={typeColors[types[1]] ?? primary} />
	<circle cx="20" cy="21" r="10" fill="#212837" stroke="#ffe8a5" stroke-width="1.5" />
	<text x="20" y="25" fill="white" text-anchor="middle" font-size="12" font-weight="bold">
		{position}
	</text>
</svg>
