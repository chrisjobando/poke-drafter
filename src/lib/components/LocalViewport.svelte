<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { onMount, type Snippet } from 'svelte';

	interface Props {
		children: Snippet;
	}
	const { children }: Props = $props();
	const views = [
		{ name: 'Mobile', width: 390, height: 844, icon: 'M7 2h10v20H7zM11 19h2' },
		{ name: 'Tablet', width: 768, height: 1024, icon: 'M4 2h16v20H4zM11 19h2' },
		{ name: 'Desktop', width: 1280, height: Infinity, icon: 'M2 4h20v13H2zM12 17v3m-5 0h10' }
	];
	const key = 'pokedrafter:local-view';
	let selected = $state(views[2]);
	let scrollport: HTMLDivElement;
	let width = $state(0);
	let height = $state(0);
	const device = $derived(selected.name !== 'Desktop');
	const frameWidth = $derived(device ? selected.width : Math.max(width, selected.width));
	const fit = $derived(frameWidth && width ? Math.min(1, width / frameWidth) : 1);
	const frameHeight = $derived(Math.min(selected.height, Math.floor(height / fit)));

	afterNavigate(({ from, to }) => {
		if (from && from.url.pathname !== to?.url.pathname) scrollport.scrollTop = 0;
	});

	onMount(() => {
		try {
			const name = sessionStorage.getItem(key);
			selected = views.find((view) => view.name === name) ?? views[2];
		} catch (error) {
			console.warn('Local view preference is unavailable.', error);
		}
	});

	function choose(view: (typeof views)[number]) {
		selected = view;
		try {
			sessionStorage.setItem(key, view.name);
		} catch (error) {
			console.warn('Local view applies only to this page.', error);
		}
	}
</script>

<div class="viewport">
	<div class="bar">
		<strong>Local preview</strong>
		<div role="group" aria-label="View mode">
			{#each views as view (view.name)}
				<button
					type="button"
					aria-pressed={selected.name === view.name}
					onclick={() => choose(view)}
				>
					<svg
						aria-hidden="true"
						width="17"
						height="17"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-width="1.8"
						stroke-linecap="round"
						stroke-linejoin="round"
						fill="none"
					>
						<path d={view.icon} />
					</svg>
					{view.name}
				</button>
			{/each}
		</div>
		<output aria-label="Preview size">
			{frameWidth} × {frameHeight}{fit < 1 ? ` · ${Math.round(fit * 100)}%` : ''}
		</output>
	</div>
	<div class="stage" bind:clientWidth={width} bind:clientHeight={height}>
		<div
			class="frame"
			data-preview-frame
			class:device
			style:--view-width={frameWidth ? `${frameWidth}px` : '100vw'}
			style:--view-height={frameHeight ? `${frameHeight}px` : '100dvh'}
			style:--fit={fit}
		>
			<div class="scrollport" bind:this={scrollport}>
				{@render children()}
			</div>
		</div>
	</div>
</div>

<style>
	.viewport {
		display: grid;
		height: 100dvh;
		grid-template-rows: 52px minmax(0, 1fr);
		background: color-mix(in srgb, var(--ob-line) 10%, var(--ob-bg));
	}
	.bar {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		padding-inline: clamp(4px, 2vw, 28px);
		background: var(--ob-surface);
		border-bottom: 1px solid var(--ob-line);
		font-size: 0.85rem;
	}
	.bar > div {
		display: flex;
		grid-column: 2;
		padding: 2px;
		gap: 2px;
		background: var(--ob-bg);
		border: 1px solid var(--ob-line);
		border-radius: 12px;
	}
	button {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 36px;
		padding-inline: clamp(6px, 2vw, 14px);
		border-radius: 9px;
		font-weight: 650;
		cursor: pointer;
	}
	button:hover {
		background: color-mix(in srgb, var(--ob-accent) 12%, transparent);
	}
	button[aria-pressed='true'] {
		color: var(--ob-on-accent);
		background: var(--ob-accent);
	}
	button:focus-visible {
		outline: 2px solid var(--ob-focus);
		outline-offset: 2px;
	}
	output {
		text-align: right;
		color: var(--ob-muted);
		font-variant-numeric: tabular-nums;
	}
	.stage {
		position: relative;
		overflow: clip;
	}
	.frame {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%) scale(var(--fit));
		width: var(--view-width);
		height: var(--view-height);
		overflow: clip;
		background: var(--ob-bg);
	}
	.scrollport {
		height: 100%;
		overflow: auto;
	}
	.device {
		outline: 1px solid var(--ob-line);
		border-radius: 14px;
		box-shadow: 0 7px 22px #0002;
	}
	.frame :global(.ob-dialog) {
		zoom: var(--fit);
		max-width: calc(var(--view-width) * 0.96);
		max-height: var(--view-height);
		inset-block: calc(52px / var(--fit)) 0;
		margin-block: auto;
	}
	.frame :global(.ob-dialog[data-placement='end']) {
		margin-right: max(0px, (100vw - var(--view-width)) / 2);
	}
	@media (width < 650px) {
		.bar strong,
		output {
			display: none;
		}
		button {
			font-size: 0.78rem;
			gap: 4px;
		}
	}
</style>
