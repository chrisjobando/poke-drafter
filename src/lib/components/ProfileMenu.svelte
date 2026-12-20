<script module lang="ts">
	import type { Portrait } from '#lib/db/schema/PortraitSchema.ts';

	export interface MenuUser {
		name?: string;
		email?: string;
		portrait?: Portrait;
	}
</script>

<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { TrainerPortrait } from './pokemon/index.ts';

	interface Props {
		user: MenuUser;
	}

	const { user }: Props = $props();
	let menu: HTMLDetailsElement;
	let trigger: HTMLElement;

	function dismissOutside(event: Event) {
		if (menu.open && !event.composedPath().includes(menu)) menu.open = false;
	}

	function escape(event: KeyboardEvent) {
		if (!menu.open || event.key !== 'Escape') return;
		menu.open = false;
		trigger.focus();
	}

	afterNavigate(({ from }) => {
		if (from) menu.open = false;
	});
</script>

<svelte:window onpointerdown={dismissOutside} onfocusin={dismissOutside} onkeydown={escape} />

<details class="relative ml-auto" bind:this={menu}>
	<summary class="avatar ob-button" data-variant="secondary" bind:this={trigger}>
		<span class="sr-only">Profile menu{user.name ? ` for ${user.name}` : ''}</span>
		<TrainerPortrait portrait={user.portrait} />
	</summary>
	<nav class="ob-menu" data-end="true" aria-label="Trainer account">
		<div class="border-b border-line/30 px-3 py-2 wrap-anywhere">
			<strong class="block font-heading">{user.name ?? 'Trainer'}</strong>
			{#if user.email}<span class="block text-sm text-muted">{user.email}</span>{/if}
		</div>
		<a href={resolve('/(app)/series')}>
			<svg aria-hidden="true" viewBox="0 0 24 24">
				<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5" />
			</svg>
			My series
		</a>
		<a href={resolve('/(app)/account')}>
			<svg aria-hidden="true" viewBox="0 0 24 24">
				<circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 6 0 0 1 16 0v2" />
			</svg>
			Profile &amp; settings
		</a>
		<form class="border-t border-line/30" action={resolve('/(auth)/auth/signout')} method="POST">
			<button type="submit">
				<svg aria-hidden="true" viewBox="0 0 24 24">
					<path d="M10 4H4v16h6m0-8h11m-5-5 5 5-5 5" />
				</svg>
				Sign out
			</button>
		</form>
	</nav>
</details>

<style>
	.avatar.ob-button {
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		padding: 0;
		border-radius: 50%;
		background-color: var(--ob-bg);
	}
	.avatar::-webkit-details-marker {
		display: none;
	}
	.avatar:hover,
	details[open] .avatar {
		border-color: var(--ob-focus);
	}
	nav.ob-menu {
		width: min(17rem, 100cqw - 2rem);
		max-height: calc(var(--view-height, 100dvh) - 6rem);
		overscroll-behavior: contain;
	}
	nav.ob-menu :is(a, button) {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		min-height: 44px;
		padding-inline: 0.75rem;
		border-radius: 8px;
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--ob-text);
		text-decoration: none;
		outline-offset: -2px;
	}
	nav.ob-menu :is(a, button):hover {
		background: color-mix(in srgb, var(--ob-accent) 9%, var(--ob-surface));
	}
	nav svg {
		width: 18px;
		height: 18px;
		flex-shrink: 0;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
