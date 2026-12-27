<script module lang="ts">
	import { dev } from '$app/env';
	import type { Snippet } from 'svelte';

	// Resolve before SSR/hydration so wrapping never remounts the app.
	// Keep this separate from refinedHybrid so production omits preview code and CSS.
	const LocalViewport =
		import.meta.env.DEV && dev ? (await import('./LocalViewport.svelte')).default : undefined;
</script>

<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Link } from '@chrisjobando/obando-ui/svelte';
	import { refinedHybrid } from '@chrisjobando/obando-ui/refined';
	import ProfileMenu, { type MenuUser } from './ProfileMenu.svelte';
	import ThemePicker from './ThemePicker.svelte';
	import { version } from '../../../package.json';
	import '../../app.css';

	interface Props {
		children: Snippet;
		user?: MenuUser | null;
	}
	const { children, user }: Props = $props();
</script>

{#snippet app()}
	<div
		class={[
			'ob-depth ob-refined ob-honeycomb @container/app flex flex-col',
			'min-h-[var(--view-height,100dvh)]'
		]}
		use:refinedHybrid
	>
		<a
			href="#main-content"
			class="absolute top-2 left-2 z-20 rounded-lg bg-surface px-4 py-3 not-focus:sr-only"
		>
			Skip to main content
		</a>
		<header class="relative z-10 border-b border-line bg-surface">
			<div class="page-width flex flex-wrap items-center justify-between gap-2 py-3">
				<a
					href={resolve('/(app)')}
					class="flex min-h-11 min-w-11 items-center justify-center gap-1 font-heading text-lg font-bold tracking-tight text-[light-dark(var(--ob-text),white)] no-underline hover:text-[light-dark(var(--ob-text),white)] hover:no-underline @min-[26rem]/app:gap-2 @min-[26rem]/app:text-xl @min-[40rem]/app:text-2xl"
				>
					<img
						src="/favicon.png"
						width="36"
						height="36"
						alt=""
						class="[image-rendering:pixelated]"
					/>
					<span>PokeDrafter</span>
				</a>
				{#if user}
					<ProfileMenu {user} />
				{:else}
					<ThemePicker compact />
				{/if}
			</div>
		</header>
		<main
			id="main-content"
			tabindex="-1"
			class="page-width flex flex-1 flex-col py-6 @min-[40rem]/app:py-10"
		>
			{@render children()}
		</main>
		<footer class="relative border-t border-line">
			<div class="page-width flex flex-wrap items-center justify-between gap-x-4 py-2 text-sm">
				<nav class="flex flex-wrap gap-x-4" aria-label="Legal">
					<Link
						href={resolve('/privacy')}
						class="inline-flex min-h-11 items-center"
						aria-current={page.url.pathname === resolve('/privacy') ? 'page' : undefined}
					>
						Privacy policy
					</Link>
					<Link
						href={resolve('/terms')}
						class="inline-flex min-h-11 items-center"
						aria-current={page.url.pathname === resolve('/terms') ? 'page' : undefined}
					>
						Terms of use
					</Link>
				</nav>
				<Link
					href="https://github.com/chrisjobando/poke-drafter/releases"
					class="inline-flex min-h-11 items-center"
				>
					PokeDrafter v{version}
				</Link>
			</div>
		</footer>
	</div>
{/snippet}

{#if dev && LocalViewport && ['localhost', '127.0.0.1', '[::1]'].includes(page.url.hostname)}
	<LocalViewport>
		{@render app()}
	</LocalViewport>
{:else}
	{@render app()}
{/if}
