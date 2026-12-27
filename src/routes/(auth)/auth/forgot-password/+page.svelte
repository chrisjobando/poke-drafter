<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, Link, Notice, TextField } from '@chrisjobando/obando-ui/svelte';
	import { createAuthSubmission } from '#lib/components/forms/authSubmission.svelte.ts';
	import { FormMessage } from '#lib/components/forms/index.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	const submission = createAuthSubmission();
	const heading = $derived(form?.success ? 'Check your email' : 'Reset password');
</script>

<svelte:head><title>{heading} | PokeDrafter</title></svelte:head>

<form class="auth-form" method="POST" use:enhance={submission.submit}>
	<h1>{heading}</h1>
	{#if !submission.pending}
		{#if data.expired && !form}
			<Notice kind="error">
				This reset link expired or could not be verified. Request a new one.
			</Notice>
		{/if}
		<FormMessage form={submission.failure ?? form} />
	{/if}
	{#if form?.success}
		<p>
			Open the link in this browser to choose a new password. Check your spam folder if it hasn’t
			arrived.
		</p>
	{:else}
		<p>Enter your account email to request a reset link.</p>
		<TextField
			label="Email address"
			id="email"
			type="email"
			name="email"
			required
			autocomplete="email"
			spellcheck={false}
			value={form?.email}
			error={form?.errors?.email}
		/>
		<Button type="submit" busy={submission.pending}>
			{submission.pending ? 'Sending…' : 'Send reset link'}
		</Button>
	{/if}
	<Link
		class="ob-button justify-self-center no-underline"
		data-variant="secondary"
		href={resolve(data.invite ? `auth/signin?invite=${data.invite}` : 'auth/signin')}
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
		<span>Back to sign in</span>
	</Link>
</form>
