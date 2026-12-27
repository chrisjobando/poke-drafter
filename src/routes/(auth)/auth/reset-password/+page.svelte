<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, Link, TextField } from '@chrisjobando/obando-ui/svelte';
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
			<Link
				class="ob-button justify-self-center no-underline"
				data-variant="secondary"
				href={resolve('/(app)/join/[code]', { code: data.invite })}
			>
				<span>Review invitation</span>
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
		{:else}
			<Link
				class="ob-button justify-self-center no-underline"
				data-variant="secondary"
				href={resolve('/(app)/series')}
			>
				<span>Go to My series</span>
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
			<Link
				class="ob-button justify-self-center no-underline"
				data-variant="secondary"
				href={resolve(
					data.invite ? `auth/forgot-password?invite=${data.invite}` : 'auth/forgot-password'
				)}
			>
				<span>Request another reset link</span>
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
		{/if}
		<Link
			class="ob-button justify-self-center no-underline"
			data-variant="secondary"
			href={resolve('/(app)/account')}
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
			<span>Back to Profile &amp; settings</span>
		</Link>
	{/if}
</form>
