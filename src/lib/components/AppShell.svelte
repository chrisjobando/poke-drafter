<script lang="ts">
	import { resolve } from '$app/paths';
	import { dev } from '$app/env';
	import { page } from '$app/state';
	import LocalViewport from './LocalViewport.svelte';
	import { parallax } from '@chrisjobando/obando-ui/parallax';
	import { Button } from '@chrisjobando/obando-ui/svelte';
	import { onMount, type Snippet } from 'svelte';
	import '../../app.css';

	interface Props {
		children: Snippet;
		signedIn?: boolean;
	}
	const { children, signedIn = false }: Props = $props();

	const modes = [
		{ name: 'system', label: 'Use system theme', path: 'M3 4h18v13H3zM12 17v3m-4 0h8' },
		{
			name: 'light',
			label: 'Light mode',
			path: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5'
		},
		{ name: 'dark', label: 'Dark mode', path: 'M21 14A9 9 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z' }
	];
	let theme = $state('system');

	function setTheme(mode: string) {
		theme = mode;
		if (mode === 'system') delete document.documentElement.dataset.theme;
		else document.documentElement.dataset.theme = mode;
		try {
			localStorage.setItem('obando-theme', mode);
		} catch (error) {
			console.warn('Theme applies to this page only.', error);
		}
	}

	onMount(() => {
		theme = document.documentElement.dataset.theme ?? 'system';
	});
</script>

{#snippet app()}
	<div class="ob-depth @container/app flex min-h-[var(--view-height,100dvh)] flex-col">
		<div class="ob-dots" aria-hidden="true" use:parallax></div>
		<a
			href="#main-content"
			class="absolute top-2 left-2 z-10 rounded-lg bg-surface px-4 py-3 not-focus:sr-only"
		>
			Skip to main content
		</a>
		<header class="border-b border-line bg-surface">
			<div class="page-width flex flex-wrap items-center justify-between gap-2 py-3">
				<a
					href={resolve('/(app)')}
					class="flex min-h-11 min-w-11 items-center justify-center gap-1 font-heading text-lg font-bold tracking-tight text-ink no-underline @min-[26rem]/app:gap-2 @min-[26rem]/app:text-xl @min-[40rem]/app:text-2xl"
				>
					<img
						src="/favicon.png"
						width="36"
						height="36"
						alt=""
						class="[image-rendering:pixelated]"
					/>
					<span class={signedIn ? '@max-[24rem]/app:sr-only' : undefined}>PokeDrafter</span>
				</a>
				<div class="ob-cluster">
					<fieldset class="flex rounded-xl border border-line bg-canvas p-0.5">
						<legend class="sr-only">Color theme</legend>
						{#each modes as mode (mode.name)}
							<label title={mode.label} class="relative cursor-pointer">
								<input
									type="radio"
									name="theme"
									class="peer sr-only"
									checked={theme === mode.name}
									onchange={() => setTheme(mode.name)}
								/>
								<span
									class="flex size-11 items-center justify-center rounded-lg text-muted peer-checked:bg-accent peer-checked:text-[var(--ob-on-accent)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus"
								>
									<span class="sr-only">{mode.label}</span>
									<svg
										aria-hidden="true"
										viewBox="0 0 24 24"
										width="19"
										height="19"
										fill="none"
										stroke="currentColor"
										stroke-width="1.8"
										stroke-linejoin="round"
										stroke-linecap="round"
									>
										<path d={mode.path} />
									</svg>
								</span>
							</label>
						{/each}
					</fieldset>
					{#if signedIn}
						<form action="/auth/signout" method="POST">
							<Button variant="secondary" type="submit" title="Sign out">
								<span class="@max-[40rem]/app:sr-only">Sign out</span>
								<svg
									class="@min-[40rem]/app:hidden"
									aria-hidden="true"
									viewBox="0 0 24 24"
									width="18"
									height="18"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
								>
									<path d="M10 4H4v16h6m0-8h11m-5-5 5 5-5 5" />
								</svg>
							</Button>
						</form>
					{/if}
				</div>
			</div>
		</header>
		<main
			id="main-content"
			tabindex="-1"
			class="page-width flex flex-1 flex-col py-6 @min-[40rem]/app:py-10"
		>
			{@render children()}
		</main>
	</div>
{/snippet}

{#if dev && ['localhost', '127.0.0.1', '[::1]'].includes(page.url.hostname)}
	<LocalViewport>{@render app()}</LocalViewport>
{:else}
	{@render app()}
{/if}
