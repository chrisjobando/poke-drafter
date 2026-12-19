<script lang="ts">
	import { Button, SelectableRow, TextField } from '@chrisjobando/obando-ui/svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { tick } from 'svelte';
	import type { IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';
	import type { IPokemonSelection } from '../store/pokemonSelectionStore.svelte';
	import pokemonNames from '#lib/names.json';

	interface Props {
		selection: IPokemonSelection;
		names?: string[];
		submit: SubmitFunction<{ selectedPokemon: IPokemonDetails }, { message: string }>;
		onclear: () => void;
		disabled: boolean;
		loading: boolean;
	}

	const { selection, names = pokemonNames, submit, onclear, disabled, loading }: Props = $props();
	let form: HTMLFormElement;
	const query = $derived(selection.pokemonName.trim().toLowerCase());
	const matches = $derived(
		names.filter((name) => name.toLowerCase().startsWith(query)).slice(0, 6)
	);

	async function choose(name: string) {
		selection.pokemonName = name;
		await tick();
		form.requestSubmit();
	}
</script>

<form
	action="?/previewPokemon"
	method="POST"
	bind:this={form}
	use:enhance={submit}
	class="ob-stack"
>
	<div class="flex flex-wrap items-end gap-3">
		<div class="min-w-40 flex-1">
			<TextField
				label="Search by name"
				id="pokemon_search"
				type="search"
				name="pokemon_name"
				placeholder="Try Pikachu"
				autocomplete="off"
				required
				{disabled}
				bind:value={selection.pokemonName}
				oninput={onclear}
			/>
		</div>
		<Button type="submit" variant="secondary" {disabled} busy={loading}>
			{loading ? 'Loading…' : 'Preview'}
		</Button>
	</div>
	<div class="@container">
		<div class="grid gap-3 @min-[19.5rem]:grid-cols-2 @min-[38rem]:grid-cols-3">
			{#each matches as name (name)}
				<SelectableRow
					{disabled}
					selected={!!selection.selectedPokemon && query === name.toLowerCase()}
					onclick={() => choose(name)}
				>
					{name}
				</SelectableRow>
			{:else}
				<p class="col-span-full text-sm text-muted">
					No suggestions. Try previewing the full name.
				</p>
			{/each}
		</div>
	</div>
</form>
