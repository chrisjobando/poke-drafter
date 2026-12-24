<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { Preview, type PreviewMode } from '@chrisjobando/obando-ui/svelte';
	import { onMount, type Snippet } from 'svelte';

	interface Props {
		children: Snippet;
	}
	const { children }: Props = $props();
	const views = {
		mobile: { name: 'Mobile', width: 390, height: 844 },
		tablet: { name: 'Tablet', width: 768, height: 1024 },
		desktop: { name: 'Desktop', width: 1280, height: Infinity }
	} satisfies Record<PreviewMode, { name: string; width: number; height: number }>;
	const key = 'pokedrafter:local-view';
	let mode = $state<PreviewMode>('desktop');
	const selected = $derived(views[mode]);
	let scrollport: HTMLDivElement;
	let width = $state(0);
	let height = $state(0);
	const device = $derived(mode !== 'desktop');
	const frameWidth = $derived(device ? selected.width : Math.max(width, selected.width));
	const fit = $derived(frameWidth && width ? Math.min(1, width / frameWidth) : 1);
	const frameHeight = $derived(Math.min(selected.height, Math.floor(height / fit)));

	afterNavigate(({ from, to }) => {
		if (from && from.url.pathname !== to?.url.pathname) scrollport.scrollTop = 0;
	});

	onMount(() => {
		try {
			const name = sessionStorage.getItem(key);
			mode = name === 'Mobile' ? 'mobile' : name === 'Tablet' ? 'tablet' : 'desktop';
		} catch (error) {
			console.warn('Local view preference is unavailable.', error);
		}
	});

	function setMode(next: PreviewMode) {
		if (next === mode) return;
		mode = next;
		scrollport.scrollTop = 0;
		try {
			sessionStorage.setItem(key, views[next].name);
		} catch (error) {
			console.warn('Local view applies only to this page.', error);
		}
	}
</script>

<div class="viewport">
	<!-- CSS-only Preview opt-in; the app below owns the persistent refinedHybrid action. -->
	<div class="ob-refined">
		<Preview bind:mode={() => mode, setMode} width={frameWidth} height={frameHeight} scale={fit} />
	</div>
	<div class="stage" bind:clientWidth={width} bind:clientHeight={height}>
		<div
			class={['frame', { device }]}
			data-preview-frame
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
</style>
