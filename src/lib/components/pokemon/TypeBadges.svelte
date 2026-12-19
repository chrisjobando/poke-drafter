<script module lang="ts">
	export const typeColors: Record<string, string> = {
		Normal: '#968e85',
		Fire: '#ed592f',
		Water: '#3884dd',
		Electric: '#e3ac10',
		Grass: '#389d56',
		Ice: '#55baca',
		Fighting: '#b42c42',
		Poison: '#a055ba',
		Ground: '#bd753e',
		Flying: '#8592ee',
		Psychic: '#f25493',
		Bug: '#89a425',
		Rock: '#a78d47',
		Ghost: '#7250a5',
		Dragon: '#4b5ad5',
		Dark: '#665460',
		Steel: '#72889f',
		Fairy: '#dd73b4'
	};
</script>

<script lang="ts">
	interface Props {
		types: string[];
	}
	const { types }: Props = $props();
</script>

<span class="flex flex-wrap gap-1">
	{#each types as type (type)}
		<span class="type-badge" style:--type-color={typeColors[type]}>{type}</span>
	{:else}
		None
	{/each}
</span>
