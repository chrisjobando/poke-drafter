<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, TextField } from '@chrisjobando/obando-ui/svelte';
	import { createAuthSubmission } from '#lib/components/forms/authSubmission.svelte.ts';
	import { FormMessage } from '#lib/components/forms/index.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	const submission = createAuthSubmission();
</script>

<svelte:head><title>New password | PokeDrafter</title></svelte:head>

<form class="auth-form" method="POST" use:enhance={submission.submit}>
	<h1>{form?.success ? 'Password changed' : 'Choose a new password'}</h1>
	{#if !submission.pending}<FormMessage form={submission.failure ?? form} />{/if}
	{#if form?.success}
		{#if data.invite}
			<a
				class="justify-self-center text-sm"
				href={resolve('/(app)/join/[code]', { code: data.invite })}
			>
				Review invitation
			</a>
		{:else}
			<a class="justify-self-center text-sm" href={resolve('/(app)/series')}>Go to My series</a>
		{/if}
	{:else}
		{#if data.email}<p>Changing the password for {data.email}</p>{/if}
		<TextField
			label="New password"
			name="password"
			id="password"
			type="password"
			autocomplete="new-password"
			required
			minlength={6}
			hint="Use at least 6 characters."
			error={form?.errors?.password}
		/>
		<TextField
			label="Confirm new password"
			name="confirm_password"
			id="confirm_password"
			type="password"
			autocomplete="new-password"
			required
			error={form?.errors?.confirm_password}
		/>
		<Button type="submit" busy={submission.pending}>
			{submission.pending ? 'Updating…' : 'Update password'}
		</Button>
		{#if form || submission.failure}
			<a
				class="justify-self-center text-sm"
				href={resolve(
					data.invite ? `auth/forgot-password?invite=${data.invite}` : 'auth/forgot-password'
				)}
			>
				Request another reset link
			</a>
		{/if}
		<a class="justify-self-center text-sm" href={resolve('/(app)/account')}>
			Back to Profile &amp; settings
		</a>
	{/if}
</form>
