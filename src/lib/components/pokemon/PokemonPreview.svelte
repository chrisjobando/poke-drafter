<script lang="ts">
	import { Avatar } from 'flowbite-svelte';
	// Interfaces
	import type { IPokemon } from '#lib/db/schema/DatabaseTypes.ts';

	interface IPokemonPreviewProps {
		pokemon?: Pick<IPokemon, 'avatar_url' | 'name'>;
		size?: 'sm' | 'lg' | 'xl';
	}

	const { size = 'sm', pokemon }: IPokemonPreviewProps = $props();
</script>

<Avatar alt={pokemon?.name ?? 'Empty Slot'} src={pokemon?.avatar_url ?? undefined} {size} />
