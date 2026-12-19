<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { Notice } from '@chrisjobando/obando-ui/svelte';
	import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
	import type { IPokemonSelection } from '../store/pokemonSelectionStore.svelte.ts';
	import type { Favorites } from '../store/favorites.svelte.ts';
	import PickIndicator from '../pokemon/PickIndicator.svelte';
	import { recommendations, searchDex, type DexEntry } from '#lib/series/pokedex.ts';

	interface Props {
		selection: IPokemonSelection;
		entries: DexEntry[];
		favorites: Favorites;
		selectedId?: number;
		submit: SubmitFunction<{ selectedPokemon: IPokemonDetails }, { message: string }>;
		onclear: () => void;
		onbrowse: (favoritesOnly: boolean) => void;
		disabled: boolean;
		loading: boolean;
	}

	const {
		selection,
		entries,
		favorites,
		selectedId,
		submit,
		onclear,
		onbrowse,
		disabled,
		loading
	}: Props = $props();
	let mode = $state<'Recommended' | 'Favorites'>('Recommended');
	const query = $derived(selection.pokemonName.trim());
	const matches = $derived.by(() => {
		if (query) return searchDex(entries, query);
		if (mode === 'Recommended') return entries.filter((entry) => !entry.pick);
		const byId = new Map(entries.map((entry) => [entry.id, entry]));
		return favorites.ids.flatMap((id) => byId.get(id) ?? []);
	});
	const visible = $derived(
		!query && mode === 'Recommended' ? recommendations(matches) : matches.slice(0, 6)
	);

	function chooseMode(value: typeof mode) {
		selection.pokemonName = '';
		mode = value;
	}

	const previewSearch: Props['submit'] = (event) => {
		if (query && matches.length) event.formData.set('pokemon_name', matches[0].name);
		return submit(event);
	};
</script>

<div class="dex-search">
	<form class="dex-terminal" action="?/previewPokemon" method="POST" use:enhance={previewSearch}>
		<div class="flex items-center justify-between gap-2">
			<label for="pokemon_search">Search by name or #</label>
			<span aria-live="polite">
				{#if query}
					{matches.length} {matches.length === 1 ? 'match' : 'matches'}
				{:else if mode === 'Favorites'}
					{matches.length} saved
				{:else}
					{matches.length} available
				{/if}
			</span>
		</div>
		<div class="mt-2 flex items-center gap-2">
			<input
				id="pokemon_search"
				type="search"
				name="pokemon_name"
				placeholder="Name or number"
				autocomplete="off"
				required
				{disabled}
				bind:value={selection.pokemonName}
				oninput={onclear}
			/>
			<button
				type="submit"
				class="dex-gold"
				disabled={disabled || loading || (!!query && !matches.length)}
			>
				{loading ? 'Scanning…' : 'Preview'}
			</button>
		</div>
	</form>
	<form
		class="dex-keys"
		aria-label={query ? 'Search matches' : mode}
		action="?/previewPokemon"
		method="POST"
		use:enhance={submit}
	>
		{#each visible as entry (entry.id)}
			{@const pick = entry.pick}
			<button
				class:taken={!!pick}
				class:mine={pick?.mine}
				type="submit"
				name="pokemon_name"
				value={entry.name}
				{disabled}
				aria-pressed={selectedId === entry.id}
			>
				{#if pick}
					<PickIndicator {pick} />
				{/if}
				<span class="min-w-0">
					{entry.name}
					<small aria-hidden="true">#{entry.id} · {entry.type.join(' / ')}</small>
				</span>
			</button>
		{:else}
			<p class="col-span-full row-span-full self-center p-4 text-center text-sm text-white">
				{query
					? 'No matches. Try a different name or number.'
					: mode === 'Favorites'
						? 'Star a Pokémon in its preview or in Browse to save it here.'
						: 'No available picks left.'}
			</p>
		{/each}
	</form>
	<div class="dex-modes" role="group" aria-label="Pokédex modes">
		<button
			type="button"
			{disabled}
			aria-pressed={!query && mode === 'Recommended'}
			onclick={() => chooseMode('Recommended')}
		>
			Recommended
		</button>
		<button
			type="button"
			{disabled}
			aria-pressed={!query && mode === 'Favorites'}
			onclick={() => chooseMode('Favorites')}
		>
			Favorites
		</button>
		<button
			type="button"
			{disabled}
			aria-haspopup="dialog"
			onclick={() => onbrowse(!query && mode === 'Favorites' && matches.length > 0)}
		>
			Browse{query && matches.length > 6 ? ` (${matches.length})` : ''}
		</button>
	</div>
	{#if favorites.warning}<Notice kind="info">{favorites.warning}</Notice>{/if}
</div>
