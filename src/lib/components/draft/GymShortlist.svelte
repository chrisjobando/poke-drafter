<script lang="ts">
	import { enhance } from '$app/forms';
	import { Notice, Select } from '@chrisjobando/obando-ui/svelte';
	import { catalog } from '#lib/series/catalog.ts';
	import { createShortlist, type Favorites } from '../store/favorites.svelte.ts';
	import type { DraftPick, PreviewSubmit } from '../store/pokemonSelectionStore.svelte.ts';

	interface Props {
		trainerId: string;
		gym: string;
		favorites: Favorites;
		drafted?: ReadonlyMap<string, DraftPick>;
		submit: PreviewSubmit;
		busy: boolean;
	}

	const { trainerId, gym, favorites, drafted, submit, busy }: Props = $props();
	const list = createShortlist(
		() => trainerId,
		() => gym
	);
	let open = $state(false);
	const candidates = $derived.by(() => {
		const chosen = new Set(list.ids);
		return favorites.ids.filter((id) => !chosen.has(id));
	});
	const picks = $derived(list.ids.map((id) => catalog.get(id)!));
	const firstAvailable = $derived(drafted && picks.find((entry) => !drafted.has(entry.name)));

	function move(index: number, by: number) {
		const next = [...list.ids];
		const [id] = next.splice(index, 1);
		next.splice(index + by, 0, id);
		list.save(next);
	}
</script>

<details bind:open class="border-y border-line/30 text-sm">
	<summary class="cursor-pointer py-3 font-heading font-semibold">
		My shortlist{picks.length ? ` · ${picks.length}` : ''}
		{#if drafted && picks.length}
			<span class="ml-2 font-normal text-muted">
				{firstAvailable ? `First available: ${firstAvailable.name}` : 'All taken'}
			</span>
		{/if}
	</summary>
	{#if open}
		<div class="grid max-w-2xl gap-3 pb-3">
			<p class="text-muted">
				Private to this browser. Listing a Pokémon doesn’t reserve or draft it.
				{#if !drafted}Availability updates on your turn.{/if}
			</p>
			{#if list.warning}<Notice>{list.warning}</Notice>{/if}
			{#if candidates.length}
				<Select
					label="Add a favorite"
					class="max-w-sm"
					options={[
						{ value: '', label: 'Choose a Pokémon', disabled: true },
						...candidates.map((id) => ({ value: String(id), label: catalog.get(id)!.name }))
					]}
					value=""
					onchange={(event) => {
						const id = Number(event.currentTarget.value);
						if (candidates.includes(id)) list.save([...list.ids, id]);
						event.currentTarget.value = '';
					}}
				/>
			{:else if !picks.length}
				<p>Star Pokémon in the Pokédex to add them here.</p>
			{/if}
			{#if picks.length}
				<form method="POST" action="?/previewPokemon" use:enhance={submit}>
					<ol
						aria-label="Shortlist priority"
						class="max-h-72 divide-y divide-line/30 overflow-y-auto"
					>
						{#each picks as entry, i (entry.id)}
							{@const pick = drafted?.get(entry.name)}
							<li class="flex items-center gap-2">
								<span class="text-muted tabular-nums">{i + 1}.</span>
								<div class="min-w-0 flex-1 wrap-anywhere">
									{#if drafted}
										<button
											class="min-h-11 cursor-pointer text-left font-semibold text-focus underline"
											type="submit"
											name="pokemon_name"
											value={entry.name}
											aria-label={`Preview ${entry.name} from shortlist`}
											disabled={busy}
										>
											{entry.name}
										</button>
									{:else}
										<strong>{entry.name}</strong>
									{/if}
									{#if pick}
										<span class="block pb-1 text-muted">
											Taken · {pick.mine ? 'You' : pick.trainer}
										</span>
									{/if}
								</div>
								<div class="flex">
									<button
										type="button"
										aria-label={`Move ${entry.name} up`}
										disabled={i === 0}
										onclick={() => move(i, -1)}
									>
										↑
									</button>
									<button
										type="button"
										aria-label={`Move ${entry.name} down`}
										disabled={i === picks.length - 1}
										onclick={() => move(i, 1)}
									>
										↓
									</button>
									<button
										type="button"
										aria-label={`Remove ${entry.name} from shortlist`}
										onclick={() => list.save(list.ids.filter((id) => id !== entry.id))}
									>
										×
									</button>
								</div>
							</li>
						{/each}
					</ol>
				</form>
			{/if}
		</div>
	{/if}
</details>

<style>
	button[type='button'] {
		width: 44px;
		height: 44px;
		font-size: 1.25rem;
		color: var(--ob-focus);
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	button[type='button']:enabled:hover {
		background: var(--ob-surface);
	}
</style>
