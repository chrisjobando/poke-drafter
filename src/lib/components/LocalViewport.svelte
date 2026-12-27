<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { PUBLIC_LOCAL_PREVIEW } from '$app/env/public';
	import { PreviewShell, type PreviewView } from '@chrisjobando/obando-ui/preview';
	import { onMount, type Snippet } from 'svelte';
	import PreviewControls from './PreviewControls.svelte';

	interface Props {
		children: Snippet;
	}
	const { children: content }: Props = $props();
	const names = { mobile: 'Mobile', tablet: 'Tablet', desktop: 'Desktop' } as const;
	const key = 'pokedrafter:local-view';
	let mode = $state<PreviewView>('desktop');
	let scrollport: HTMLDivElement | undefined;
	function exposeScrollport(node: HTMLDivElement) {
		scrollport = node;
		return () => {
			scrollport = undefined;
		};
	}

	afterNavigate(({ from, to }) => {
		if (scrollport && from && from.url.pathname !== to?.url.pathname) scrollport.scrollTop = 0;
	});

	onMount(() => {
		try {
			const name = sessionStorage.getItem(key);
			mode = name === 'Mobile' ? 'mobile' : name === 'Tablet' ? 'tablet' : 'desktop';
		} catch (error) {
			console.warn('Local view preference is unavailable.', error);
		}
	});

	function setMode(next: PreviewView) {
		if (next === mode) return;
		mode = next;
		if (scrollport) scrollport.scrollTop = 0;
		try {
			sessionStorage.setItem(key, names[next]);
		} catch (error) {
			console.warn('Local view applies only to this page.', error);
		}
	}
</script>

<div class="ob-refined">
	<PreviewShell bind:mode={() => mode, setMode}>
		{#snippet tools()}
			{#if PUBLIC_LOCAL_PREVIEW}<PreviewControls />{/if}
		{/snippet}
		{#snippet children(viewport)}
			<div class="frame" data-preview-frame style:--view-height={`${viewport.height}px`}>
				<div class={['scrollport', { device: mode !== 'desktop' }]} {@attach exposeScrollport}>
					{@render content()}
				</div>
			</div>
		{/snippet}
	</PreviewShell>
</div>

<style>
	.frame {
		width: 100%;
		height: 100%;
	}
	.scrollport {
		height: 100%;
		overflow: auto;
		background: var(--ob-bg);
	}
	.device {
		outline: 1px solid var(--ob-line);
		border-radius: 14px;
		box-shadow: 0 7px 22px #0002;
	}
	/* v0.7.3 scales the stage, but does not place native top-layer app dialogs. */
	.scrollport :global(.ob-dialog) {
		zoom: var(--fit);
		max-width: calc(var(--view-width) * 0.96);
		max-height: var(--view-height);
		inset-block: calc(var(--toolbar-height) / var(--fit)) 0;
		margin-block: auto;
	}
	.scrollport :global(.ob-dialog[data-placement='end']) {
		margin-right: max(0px, (100vw - var(--view-width)) / 2);
	}
</style>
