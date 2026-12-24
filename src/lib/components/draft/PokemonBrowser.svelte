<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button, Checkbox, Dialog, Notice, Select } from '@chrisjobando/obando-ui/svelte';
	import { selectionMotion, valueMotion } from '@chrisjobando/obando-ui/refined';
	import { onDestroy, tick, untrack, type Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { PreviewSubmit } from '../store/pokemonSelectionStore.svelte.ts';
	import { browseDex, recommendations, sortLabels, type DexEntry } from '#lib/series/pokedex.ts';
	import { gymTypes } from '#lib/typeChart.ts';
	import {
		FavoriteButton,
		PickIndicator,
		PokemonPreview,
		TypeBadges,
		TypeEmblem,
		typeColors
	} from '../pokemon/index.ts';
	import type { Favorites } from '../store/favorites.svelte.ts';
	import PokemonComparison from './PokemonComparison.svelte';
	import { feedbackTiming } from './turnCue.svelte.ts';
	import './browser.css';

	interface Props {
		entries: DexEntry[];
		favorites: Favorites;
		favoritesOnly: boolean;
		initialQuery: string;
		selectedEntry?: DexEntry;
		portrait?: string | null;
		narrow: boolean;
		loading: boolean;
		drafting: boolean;
		message?: string;
		submit: PreviewSubmit;
		children: Snippet;
	}
	const {
		entries,
		favorites,
		favoritesOnly,
		initialQuery,
		selectedEntry,
		portrait,
		narrow,
		loading,
		drafting,
		message,
		submit,
		children
	}: Props = $props();
	const batch = 36;
	const generations = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
	const statuses = [
		['', 'All'],
		['available', 'Available'],
		['taken', 'Taken']
	];
	const sorts = Object.entries(sortLabels).map(([value, label]) => ({ value, label }));
	let query = $state(untrack(() => initialQuery));
	let saved = $state(untrack(() => favoritesOnly));
	let expanded = $state(false);
	let type = $state('');
	let generation = $state('');
	let availability = $state('');
	let sort = $state<keyof typeof sortLabels>('recommended');
	let limit = $state(batch);
	let comparisonIds = $state<number[]>([]);
	let comparisonOpen = $state(false);
	let comparisonDialog = $state<HTMLDialogElement>();
	let search: HTMLInputElement;
	let filterToggle: HTMLButtonElement;
	let filters = $state<HTMLDivElement>();
	let list: HTMLDivElement;
	let body: HTMLDivElement;
	let resultScroll = 0;
	let lastSelection = untrack(() => selectedEntry?.id);
	const editing = $derived(narrow && expanded);
	const activeFilters = $derived(
		[type, generation && `Gen ${generations[Number(generation) - 1]}`].filter(Boolean).join(' · ')
	);
	const recommended = $derived(recommendations(entries).map((entry) => entry.id));
	const taken = $derived(entries.filter((entry) => entry.pick).length);
	const results = $derived(
		browseDex(
			saved ? entries.filter((entry) => favorites.ids.includes(entry.id)) : entries,
			{ query, type, generation, availability, sort },
			recommended
		)
	);
	const visible = $derived(results.slice(0, limit));
	const comparison = $derived(
		comparisonIds.map((id) => entries.find((entry) => entry.id === id)).filter((entry) => !!entry)
	);

	function openComparison() {
		if (comparison.length !== 2 || !comparisonDialog?.isConnected) return;
		// Open natively before syncing state, including when a close event is still queued.
		if (!comparisonDialog.open) comparisonDialog.showModal();
		comparisonOpen = true;
	}

	onDestroy(() => {
		// Release the native top layer and restore focus before Browse removes this component.
		comparisonDialog?.close();
	});

	async function toggleComparison(id: number) {
		const ids = comparison.map((entry) => entry.id);
		if (ids.includes(id)) {
			comparisonIds = ids.filter((selected) => selected !== id);
		} else if (ids.length < 2) {
			comparisonIds = [...ids, id];
			if (comparisonIds.length === 2) {
				await tick();
				openComparison();
			}
		}
	}

	$effect(() => {
		const id = selectedEntry?.id;
		const changed = id && id !== lastSelection;
		lastSelection = id;
		if (!changed || narrow || prefersReducedMotion.current) return;

		const source = list.querySelector('.selected .record-art');
		const destination = body.querySelector('.dex-portrait');
		const icon = body.querySelector<HTMLElement>('.emblem-flight');
		if (!source || !destination || !icon?.animate) return;
		const readout = destination.closest('.dex-readout');
		if (readout) readout.scrollTop = 0;
		const from = source.getBoundingClientRect();
		const viewport = list.getBoundingClientRect();
		if (from.bottom < viewport.top || from.top > viewport.bottom) return;
		const to = destination.getBoundingClientRect();
		const bounds = body.getBoundingClientRect();
		const scale = bounds.width / body.offsetWidth;
		if (!scale || !from.width) return;
		const position = (rect: DOMRect) => {
			const x = (rect.left - bounds.left) / scale;
			const y = (rect.top - bounds.top) / scale;
			return `translate(${x}px, ${y}px) scale(${rect.width / from.width})`;
		};
		icon.style.width = `${from.width / scale}px`;
		const flight = icon.animate(
			[
				{ transform: position(from), opacity: 1 },
				{ opacity: 0.9, offset: 0.55 },
				{ transform: position(to), opacity: 0 }
			],
			feedbackTiming(icon)
		);
		return () => flight.cancel();
	});

	async function toggleFilters() {
		if (!expanded) resultScroll = list.scrollTop;
		expanded = !expanded;
		await tick();
		if (!expanded) {
			if (narrow) list.scrollTop = resultScroll;
			filterToggle.focus();
		} else if (narrow && filters) {
			const selected = filters.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
			(selected ?? filters.querySelector('button'))?.focus();
		}
	}

	function escape(event: KeyboardEvent) {
		if (
			event.key !== 'Escape' ||
			!expanded ||
			event.isComposing ||
			event.defaultPrevented ||
			!(event.target instanceof Element) ||
			event.target.closest('dialog') !== filterToggle.closest('dialog')
		)
			return;
		event.preventDefault();
		toggleFilters();
	}

	function restart() {
		resultScroll = 0;
		limit = batch;
		list.scrollTop = 0;
	}

	function reset() {
		query = type = generation = availability = '';
		sort = 'recommended';
		saved = false;
		restart();
	}
</script>

<svelte:window onkeydown={escape} />

<div class="dex-catalog" class:compact={narrow} class:editing>
	<div class="catalog-console">
		<div class="catalog-controls">
			<label class="catalog-search">
				<span class="sr-only">Name or number</span>
				<svg
					aria-hidden="true"
					width="20"
					height="20"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
				>
					<circle cx="10" cy="10" r="6.5" /><path d="m15 15 6 6" />
				</svg>
				<input
					type="search"
					placeholder="Search name or #"
					bind:this={search}
					bind:value={query}
					autocomplete="off"
					oninput={restart}
				/>
			</label>
			<div class="catalog-keys" role="group" aria-label="Availability">
				{#each statuses as [value, label] (value)}
					<button
						type="button"
						aria-pressed={availability === value}
						onclick={() => {
							availability = value;
							restart();
						}}
					>
						{label}
					</button>
				{/each}
			</div>
			<Select
				label="Sort by"
				options={sorts}
				bind:value={sort}
				onchange={restart}
				{@attach selectionMotion}
			/>
			<button
				bind:this={filterToggle}
				type="button"
				class="catalog-toggle"
				aria-expanded={expanded}
				onclick={toggleFilters}
			>
				<svg
					aria-hidden="true"
					viewBox="0 0 20 20"
					width="16"
					height="16"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
				>
					<path d="M1 5h5m4 0h9M1 15h9m4 0h5" /><circle cx="8" cy="5" r="2" /><circle
						cx="12"
						cy="15"
						r="2"
					/>
				</svg>
				<span>
					{expanded ? 'Done' : 'Filters'}
					{#if !expanded && activeFilters}
						<span class="filter-summary">{activeFilters}</span>
					{/if}
				</span>
			</button>
		</div>
		{#if expanded}
			<div class="catalog-filters" bind:this={filters}>
				<div role="group" aria-label="Type" class="type-keys">
					{#each gymTypes as name (name)}
						<button
							type="button"
							aria-pressed={type === name}
							onclick={() => {
								type = type === name ? '' : name;
								restart();
							}}
						>
							<TypeBadges types={[name]} />
						</button>
					{/each}
				</div>
				<div class="catalog-keys generation-keys" role="group" aria-label="Generation">
					<span>Gen</span>
					{#each generations as roman, i (roman)}
						{@const value = String(i + 1)}
						<button
							type="button"
							aria-label={`Generation ${roman}`}
							aria-pressed={generation === value}
							onclick={() => {
								generation = generation === value ? '' : value;
								restart();
							}}
						>
							{roman}
						</button>
					{/each}
				</div>
			</div>
		{/if}
		<div class="catalog-actions">
			<output aria-live="polite">
				{#if loading && narrow}
					Scanning…
				{:else}
					<span class="ob-value" use:valueMotion={results.length}>
						<span>{results.length}</span>
					</span>
					{results.length === 1 ? 'match' : 'matches'}
				{/if}
			</output>
			<span class="tally">
				<span class="ob-value" use:valueMotion={entries.length - taken}>
					<span>{entries.length - taken}</span>
				</span>
				available · <span class="ob-value" use:valueMotion={taken}><span>{taken}</span></span> taken
			</span>
			<div class="favorites-key">
				<Checkbox label="Favorites only" class="sr-only" bind:checked={saved} onchange={restart}>
					{#snippet content()}
						<i class="favorites-star" aria-hidden="true">{saved ? '★' : '☆'}</i>
						Favorites only
					{/snippet}
				</Checkbox>
			</div>
			<button type="button" onclick={reset}>Reset<span class="sr-only"> filters</span></button>
		</div>
		{#if comparison.length && !editing}
			<div class="comparison-keys" role="group" aria-label="Comparison selection">
				{#each comparison as entry (entry.id)}
					<button
						type="button"
						class="catalog-toggle"
						aria-label={`Remove ${entry.name} from comparison`}
						onclick={(event) => {
							toggleComparison(entry.id);
							if (event.detail === 0) search.focus();
						}}
					>
						{entry.name} <span aria-hidden="true">×</span>
					</button>
				{/each}
				{#if comparison.length === 2}
					<button
						type="button"
						class="catalog-toggle"
						aria-haspopup="dialog"
						onclick={openComparison}
					>
						Compare
					</button>
				{:else}
					<span role="status">Select one more to compare</span>
				{/if}
			</div>
		{/if}
	</div>
	{#if favorites.warning}<Notice kind="info">{favorites.warning}</Notice>{/if}
	{#if message && narrow}<Notice kind="error">{message}</Notice>{/if}
	<div class="catalog-body" bind:this={body}>
		{#if selectedEntry && !narrow}
			<span class="emblem-flight" aria-hidden="true">
				<TypeEmblem type={selectedEntry.type[0]} />
			</span>
		{/if}
		<div
			class="catalog-results"
			bind:this={list}
			onscroll={() => {
				if (editing) return;
				if (limit < results.length && list.scrollHeight - list.scrollTop - list.clientHeight < 180)
					limit += batch;
			}}
		>
			<form
				action="?/previewPokemon"
				method="POST"
				use:enhance={submit}
				aria-label="Pokédex results"
			>
				{#each visible as entry (entry.id)}
					{@const selected = selectedEntry?.id === entry.id}
					{@const compared = comparisonIds.includes(entry.id)}
					{@const suggested = recommended.includes(entry.id)}
					{@const score = Number(entry.score.toFixed(2))}
					<div
						class="dex-record"
						class:selected
						class:suggested
						class:claimed={!!entry.pick}
						class:mine={entry.pick?.mine}
						style:--tone={typeColors[entry.type[0]]}
					>
						<button
							type="submit"
							class="record-button"
							name="pokemon_name"
							value={entry.name}
							disabled={drafting}
							aria-pressed={selected}
							aria-label={`Preview ${entry.name}${entry.pick ? (entry.pick.mine ? ', your pick' : `, drafted by ${entry.pick.trainer}`) : ''}`}
							aria-describedby={`score-${entry.id}${suggested ? ` recommended-${entry.id}` : ''}`}
						>
							<span class="record-number">
								#{entry.id.toString().padStart(4, '0')} · Gen {generations[entry.generation - 1]}
							</span>
							<span class="record-art">
								{#if selected && portrait}
									<PokemonPreview pokemon={{ name: entry.name, avatar_url: portrait }} large />
								{:else}
									<TypeEmblem type={entry.type[0]} />
								{/if}
							</span>
							<strong class="record-name">{entry.name}</strong>
							<TypeBadges types={entry.type} />
							<span class="record-score" id={`score-${entry.id}`}>
								Draft score <strong>{score}</strong>
							</span>
							<span class="record-stat">
								{#if sort === 'attack' || sort === 'defense' || sort === 'speed'}
									{sortLabels[sort]} {entry[sort]}
								{:else}
									{entry.total} <abbr title="Base stat total">BST</abbr>
								{/if}
								{#if entry.coverage}
									· Strong vs. {entry.coverage}
								{:else if entry.advantage}
									· Advantage{/if}
							</span>
							{#if entry.pick}
								<span class="record-status">
									<PickIndicator pick={entry.pick} />{entry.pick.mine
										? entry.pick.gym
											? 'Picked earlier'
											: 'On your team'
										: entry.pick.trainer}
								</span>
							{:else if suggested}
								<span class="record-status" id={`recommended-${entry.id}`}>✦ Recommended</span>
							{/if}
						</button>
						<FavoriteButton {entry} {favorites} />
						<button
							type="button"
							class="record-compare"
							aria-label={`Compare ${entry.name}`}
							aria-pressed={compared}
							aria-haspopup={!compared && comparison.length === 1 ? 'dialog' : undefined}
							disabled={!compared && comparison.length === 2}
							onclick={() => toggleComparison(entry.id)}
						>
							<span aria-hidden="true">{compared ? '✓' : '+'}</span> Compare
						</button>
					</div>
				{:else}
					<p class="col-span-full py-8 text-center text-muted">
						{saved && !favorites.ids.length
							? 'No favorites yet. Uncheck Favorites only to browse and save Pokémon.'
							: 'No matches. Try another name or reset the filters.'}
					</p>
				{/each}
			</form>
			{#if limit < results.length}
				<Button class="mt-3 w-full" variant="secondary" onclick={() => (limit += batch)}>
					Show more
				</Button>
			{/if}
		</div>
		{#if !narrow}
			<aside
				class="dex-screen catalog-inspector"
				aria-label="Pokémon inspection"
				aria-live="polite"
				aria-busy={loading}
			>
				{#if message}
					<Notice kind="error">{message}</Notice>
				{:else if selectedEntry}
					{@render children()}
				{:else}
					<div class="dex-standby">
						<svg
							aria-hidden="true"
							viewBox="0 0 80 80"
							fill="none"
							stroke="currentColor"
							stroke-width="3"
						>
							<path d="M5 22V5h17m36 0h17v17M5 58v17h17m36 0h17V58M0 40h80" />
							<circle cx="40" cy="40" r="24" stroke-dasharray="4 4" />
						</svg>
						<h3>{loading ? 'Scanning…' : 'Select a Pokémon'}</h3>
						<p>Inspect stats, weaknesses and draft fit here without losing your place.</p>
					</div>
				{/if}
			</aside>
		{/if}
	</div>
	<!-- Keep mounted so queued native close events cannot target a replacement dialog. -->
	<Dialog title="Compare Pokémon" bind:element={comparisonDialog} bind:open={comparisonOpen}>
		{#if comparison.length === 2}
			<PokemonComparison entries={comparison} />
		{/if}
	</Dialog>
</div>

<style>
	.favorites-key {
		padding: 0;
	}
	.favorites-key :global(.ob-choice) {
		flex: 1;
		justify-content: center;
		min-height: 42px;
		margin: 0;
		padding: 4px 12px;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	/* browser.css sizes legacy favorite spans as stars, not the public rich label. */
	.favorites-key :global(.ob-choice > span) {
		display: flex;
		align-items: center;
		gap: 6px;
		width: auto;
		color: inherit;
		font: inherit;
		text-align: inherit;
	}
	.favorites-star {
		width: 1.1rem;
		color: var(--draft-gold);
		font:
			1.2rem/1 system-ui,
			sans-serif;
		text-align: center;
	}
	.favorites-key:has(:checked) .favorites-star {
		color: inherit;
	}
	@container app (width < 700px) {
		.favorites-key :global(.ob-choice) {
			padding-inline: 4px;
		}
	}
</style>
