<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, Link, TextField } from '@chrisjobando/obando-ui/svelte';
	import { ThemePicker } from '#lib/components/index.ts';
	import { createAuthSubmission } from '#lib/components/forms/authSubmission.svelte.ts';
	import { FormMessage, PortraitEditor, SocialAuth } from '#lib/components/forms/index.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	const submission = createAuthSubmission({ reset: false });
</script>

<svelte:head><title>Profile &amp; settings | PokeDrafter</title></svelte:head>

<div class="mx-auto grid w-full max-w-2xl gap-5">
	<Link
		class="ob-button justify-self-start no-underline"
		data-variant="secondary"
		href={resolve('/(app)/series')}
	>
		<svg
			class="size-4 shrink-0"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="M19 12H5m6-6-6 6 6 6" />
		</svg>
		<span>My series</span>
	</Link>
	<div class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-6">
		<h1 class="ob-title">Profile &amp; settings</h1>
		<p class="draft-status rounded-md pr-2 font-semibold">{data.name}</p>
	</div>
	<form class="ob-surface ob-stack" method="POST" use:enhance={submission.submit}>
		<h2>Trainer profile</h2>
		<TextField
			label="Trainer name"
			id="name"
			name="name"
			autocomplete="nickname"
			required
			maxlength={16}
			value={form?.name ?? data.name}
			hint="Up to 16 characters. Existing series keep the name you joined with."
			error={form && !form.success ? form.errors?.name : undefined}
		/>
		<PortraitEditor initial={form?.portrait ?? data.portrait} disabled={submission.pending} />
		{#if !submission.pending}<FormMessage form={submission.failure ?? form} />{/if}
		<Button type="submit" busy={submission.pending}>
			{submission.pending ? 'Saving…' : 'Save profile'}
		</Button>
	</form>
	<section class="ob-surface ob-stack">
		<h2>Appearance</h2>
		<ThemePicker />
		<p class="text-sm text-muted">
			Applies immediately in this browser. System follows your device.
		</p>
	</section>
	<section class="ob-surface ob-stack">
		<h2>Sign-in details</h2>
		{#if data.email}<p class="text-muted">{data.email}</p>{/if}
		<p class="text-sm text-muted">
			Connect Google or Discord here to keep using this trainer, even with a different email. An
			identity already used by another account cannot be moved here.
		</p>
		<FormMessage form={data.oauthNotice} />
		<SocialAuth intent="link" connected={data.connectedProviders} />
		<Link
			class="ob-button justify-self-start no-underline"
			data-variant="secondary"
			href={resolve('/(auth)/auth/reset-password')}
		>
			<span>
				{data.connectedProviders.includes('email') ? 'Change password' : 'Set a password'}
			</span>
			<svg
				class="size-4 shrink-0"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="M5 12h14m-6-6 6 6-6 6" />
			</svg>
		</Link>
	</section>
	<p class="text-center text-sm text-muted">PokeDrafter v{data.version}</p>
</div>
