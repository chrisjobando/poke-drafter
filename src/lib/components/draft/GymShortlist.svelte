<script lang="ts">
	import { enhance } from '$app/forms';
	import { Notice, Select } from '@chrisjobando/obando-ui/svelte';
	import { tick } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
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
	let details: HTMLDetailsElement;
	let announcement = $state('');
	let moves: Animation[] = [];
	const candidates = $derived.by(() => {
		const chosen = new Set(list.ids);
		return favorites.ids.filter((id) => !chosen.has(id));
	});
	const picks = $derived(list.ids.map((id) => catalog.get(id)!));
	const firstAvailable = $derived(drafted && picks.find((entry) => !drafted.has(entry.name)));

	function cancelMoves() {
		for (const move of moves) move.cancel();
		moves = [];
	}

	$effect(() => {
		if (open && !prefersReducedMotion.current) return cancelMoves;
	});

	async function move(button: HTMLButtonElement, index: number, by: number) {
		cancelMoves();
		const rows = details.querySelectorAll('li');
		const pair = [rows[index], rows[index + by]];
		const before = prefersReducedMotion.current ? null : pair.map((row) => row.offsetTop);
		const next = [...list.ids];
		const [id] = next.splice(index, 1);
		next.splice(index + by, 0, id);
		announcement = `${picks[index].name} moved to position ${index + by + 1} of ${next.length}.`;
		list.save(next);
		await tick();
		if (button.disabled) {
			pair[0].querySelector<HTMLButtonElement>('button[type="button"]:enabled')?.focus();
		} else {
			button.focus();
		}

		if (!before || !open || prefersReducedMotion.current || !pair[0].animate) return;
		const easing = getComputedStyle(details).getPropertyValue('--ob-ease').trim() || 'ease-out';
		moves = pair.map((row, i) =>
			row.animate(
				[{ transform: `translateY(${before[i] - row.offsetTop}px)` }, { transform: 'none' }],
				{ duration: 160, easing }
			)
		);
	}

	async function remove(index: number) {
		cancelMoves();
		announcement = `${picks[index].name} removed from shortlist.`;
		list.save(list.ids.filter((_, i) => i !== index));
		await tick();
		const buttons = details.querySelectorAll<HTMLButtonElement>('[data-remove]');
		const target =
			buttons[index] ??
			buttons[index - 1] ??
			details.querySelector('select') ??
			details.querySelector('summary');
		target?.focus();
	}
</script>

<details bind:this={details} bind:open class="draft-disclosure text-sm">
	<summary>
		My shortlist{picks.length ? ` · ${picks.length}` : ''}
		{#if drafted && picks.length}
			<span class="ml-2 font-normal text-muted">
				{firstAvailable ? `First available: ${firstAvailable.name}` : 'All taken'}
			</span>
		{/if}
	</summary>
	{#if open}
		<div class="grid max-w-2xl gap-3">
			<span role="status" class="sr-only">{announcement}</span>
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
						if (candidates.includes(id)) {
							cancelMoves();
							announcement = '';
							list.save([...list.ids, id]);
						}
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
						class="relative max-h-72 divide-y divide-line/30 overflow-y-auto"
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
										onclick={(event) => move(event.currentTarget, i, -1)}
									>
										↑
									</button>
									<button
										type="button"
										aria-label={`Move ${entry.name} down`}
										disabled={i === picks.length - 1}
										onclick={(event) => move(event.currentTarget, i, 1)}
									>
										↓
									</button>
									<button
										type="button"
										data-remove
										aria-label={`Remove ${entry.name} from shortlist`}
										onclick={() => remove(i)}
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
