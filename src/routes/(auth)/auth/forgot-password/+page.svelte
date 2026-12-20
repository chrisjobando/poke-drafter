<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, Notice, TextField } from '@chrisjobando/obando-ui/svelte';
	import { createAuthSubmission } from '#lib/components/forms/authSubmission.svelte.ts';
	import { FormMessage } from '#lib/components/forms/index.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	const submission = createAuthSubmission();
</script>

<svelte:head><title>Reset password | PokeDrafter</title></svelte:head>

<form class="auth-form" method="POST" use:enhance={submission.submit}>
	<h1>{form?.success ? 'Check your email' : 'Reset password'}</h1>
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
	<a href={resolve(data.invite ? `auth/signin?invite=${data.invite}` : 'auth/signin')}>
		Back to sign in
	</a>
</form>
