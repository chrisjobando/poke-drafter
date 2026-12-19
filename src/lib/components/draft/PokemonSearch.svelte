<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
	import type { DraftPick, IPokemonSelection } from '../store/pokemonSelectionStore.svelte.ts';
	import PickIndicator from '../pokemon/PickIndicator.svelte';
	import pokemonNames from '#lib/names.json';
	import { toPokeApiSlug } from '#lib/utils.ts';

	interface Props {
		selection: IPokemonSelection;
		names?: string[];
		drafted?: ReadonlyMap<string, DraftPick>;
		submit: SubmitFunction<{ selectedPokemon: IPokemonDetails }, { message: string }>;
		onclear: () => void;
		disabled: boolean;
		loading: boolean;
	}

	const {
		selection,
		names = pokemonNames,
		drafted,
		submit,
		onclear,
		disabled,
		loading
	}: Props = $props();
	const pageSize = 6;
	const query = $derived(selection.pokemonName.trim().toLowerCase());
	const matches = $derived(names.filter((name) => name.toLowerCase().startsWith(query)));
	const pages = $derived(Math.ceil(matches.length / pageSize));
	let page = $state(0);
	const visible = $derived(matches.slice(page * pageSize, (page + 1) * pageSize));

	function clear() {
		page = 0;
		onclear();
	}
</script>

<div class="dex-search">
	<form class="dex-terminal" action="?/previewPokemon" method="POST" use:enhance={submit}>
		<div class="flex items-center justify-between gap-2">
			<label for="pokemon_search">Search by name</label>
			<span>{matches.length} {matches.length === 1 ? 'match' : 'matches'}</span>
		</div>
		<div class="mt-2 flex items-center gap-2">
			<input
				id="pokemon_search"
				type="search"
				name="pokemon_name"
				placeholder="Enter a name"
				autocomplete="off"
				required
				{disabled}
				bind:value={selection.pokemonName}
				oninput={clear}
			/>
			<button type="submit" class="dex-gold" disabled={disabled || loading}>
				{loading ? 'Scanning…' : 'Preview'}
			</button>
		</div>
	</form>
	<form
		class="dex-keys"
		class:availability={!!drafted}
		action="?/previewPokemon"
		method="POST"
		use:enhance={submit}
	>
		{#each visible as name, index (name)}
			{@const slug = toPokeApiSlug(name)}
			{@const pick = drafted?.get(name) ?? drafted?.get(slug)}
			<button
				class:taken={!!pick}
				class:mine={pick?.mine}
				type="submit"
				name="pokemon_name"
				value={name}
				{disabled}
				aria-pressed={!!selection.selectedPokemon &&
					toPokeApiSlug(selection.selectedPokemon.name) === slug}
			>
				{#if pick}
					<PickIndicator {pick} />
				{:else}
					<span class="key-number" aria-hidden="true">0{index + 1}</span>
				{/if}
				{name}
			</button>
		{:else}
			<p class="col-span-full self-center p-3 text-sm text-white">
				No matching keys. Preview a full name or clear the search.
			</p>
		{/each}
	</form>
	<div class="dex-pager">
		<button
			type="button"
			aria-label="Previous page"
			disabled={disabled || page === 0}
			onclick={() => page--}
		>
			<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M14 3 5 10l9 7z" /></svg>
		</button>
		<output aria-live="polite">{pages ? `Page ${page + 1} / ${pages}` : 'No matches'}</output>
		<button
			type="button"
			aria-label="Next page"
			disabled={disabled || page + 1 >= pages}
			onclick={() => page++}
		>
			<svg aria-hidden="true" viewBox="0 0 20 20"><path d="m6 3 9 7-9 7z" /></svg>
		</button>
	</div>
</div>
