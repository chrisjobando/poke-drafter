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
	import { Button, Dropdown, Link } from '@chrisjobando/obando-ui/svelte';
	import { TrainerPortrait } from './pokemon/index.ts';

	interface Props {
		user: MenuUser;
	}

	const { user }: Props = $props();
	let open = $state(false);

	afterNavigate(({ from }) => {
		if (from) open = false;
	});
</script>

<div class="profile-menu ml-auto">
	<Dropdown
		label={`Profile menu for ${user.name ?? 'Trainer'}`}
		bind:open
		chevron={false}
		variant="secondary"
	>
		{#snippet trigger()}
			<TrainerPortrait portrait={user.portrait} />
		{/snippet}
		<nav aria-label="Trainer account">
			<div class="mb-1 border-b border-line/30 px-3 py-2 wrap-anywhere">
				<strong class="block font-heading">{user.name ?? 'Trainer'}</strong>
				{#if user.email}<span class="block text-sm text-muted">{user.email}</span>{/if}
			</div>
			<Link class="account-item" href={resolve('/(app)/series')}>
				<svg aria-hidden="true" viewBox="0 0 24 24">
					<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5" />
				</svg>
				My series
			</Link>
			<Link class="account-item" href={resolve('/(app)/account')}>
				<svg aria-hidden="true" viewBox="0 0 24 24">
					<circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 6 0 0 1 16 0v2" />
				</svg>
				Profile &amp; settings
			</Link>
			<form class="border-t border-line/30" action={resolve('/(auth)/auth/signout')} method="POST">
				<Button variant="secondary" class="account-item w-full text-left" type="submit">
					<svg aria-hidden="true" viewBox="0 0 24 24">
						<path d="M10 4H4v16h6m0-8h11m-5-5 5 5-5 5" />
					</svg>
					Sign out
				</Button>
			</form>
		</nav>
	</Dropdown>
</div>

<style>
	/* Style the public disclosure button contract, not library internals. */
	.profile-menu :global(button[aria-expanded]) {
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		padding: 0;
		border-radius: 50%;
		background-color: var(--ob-bg);
	}
	.profile-menu :global(button[aria-expanded]:hover),
	.profile-menu :global(button[aria-expanded='true']) {
		border-color: var(--ob-focus);
	}
	.profile-menu :global([role='group']) {
		width: min(17rem, 100cqw - 2rem);
		overscroll-behavior: contain;
	}
	.profile-menu :global(.account-item) {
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
	.profile-menu :global(.account-item:hover) {
		background: color-mix(in srgb, var(--ob-accent) 9%, var(--ob-surface));
	}
	.profile-menu :global(.account-item:focus-visible) {
		outline: 2px solid var(--ob-focus);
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
