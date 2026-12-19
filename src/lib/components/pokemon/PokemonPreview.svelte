<script lang="ts">
	import type { TeamPokemon } from '#lib/db/schema/DatabaseTypes.ts';

	interface IPokemonPreviewProps {
		pokemon: Pick<TeamPokemon, 'avatar_url' | 'name'>;
		large?: boolean;
	}

	const { large = false, pokemon }: IPokemonPreviewProps = $props();
	let failedUrl = $state<string | null>();
</script>

{#if pokemon.avatar_url && failedUrl !== pokemon.avatar_url}
	<img
		class={['object-contain [image-rendering:pixelated]', large ? 'size-36' : 'size-12']}
		src={pokemon.avatar_url}
		alt=""
		onerror={() => (failedUrl = pokemon.avatar_url)}
	/>
{:else}
	<span class="font-heading text-2xl font-bold text-focus uppercase" aria-hidden="true">
		{pokemon.name[0]}
	</span>
{/if}
