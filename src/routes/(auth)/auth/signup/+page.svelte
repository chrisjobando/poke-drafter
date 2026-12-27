<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, Link, TextField } from '@chrisjobando/obando-ui/svelte';
	import { createAuthSubmission } from '#lib/components/forms/authSubmission.svelte.ts';
	import { FormMessage, SocialAuth } from '#lib/components/forms/index.ts';
	import type { PageProps } from './$types';

	const { form, data }: PageProps = $props();
	const submission = createAuthSubmission();
	const heading = $derived(form?.success ? 'Check your email' : 'Create account');
	const errors = $derived(form && !form.success ? form.errors : undefined);
</script>

<svelte:head>
	<title>{heading} | PokeDrafter</title>
	<meta name="description" content="Sign up for PokeDrafter" />
</svelte:head>

<div class="auth-form">
	<h1>{heading}</h1>
	{#if data.invite}
		<p class="text-sm">
			Your invitation will be waiting after you sign in and create your trainer.
		</p>
	{/if}
	{#if !submission.pending}
		<FormMessage form={submission.failure ?? form} />
	{/if}
	{#if !form?.success}
		<FormMessage form={data.oauthNotice} />
		<SocialAuth invite={data.invite} />
		<p class="text-center text-sm">Or create an account with email</p>
		<form class="grid gap-5" method="post" use:enhance={submission.submit}>
			<TextField
				label="Email address"
				id="email"
				type="email"
				name="email"
				autocomplete="email"
				placeholder="trainer@example.com"
				required
				value={form?.email}
				error={errors?.email}
			/>
			<TextField
				label="Password"
				id="password"
				type="password"
				name="password"
				autocomplete="new-password"
				required
				hint="Use at least 6 characters."
				error={errors?.password}
			/>
			<TextField
				label="Confirm password"
				id="confirm_password"
				type="password"
				name="confirm_password"
				autocomplete="new-password"
				required
				error={errors?.confirm_password}
			/>
			<Button type="submit" busy={submission.pending}>
				{submission.pending ? 'Creating account…' : 'Create account'}
			</Button>
		</form>
	{/if}
	<p class="text-center text-sm">
		{#if !form?.success}Already registered?{/if}
		<Link href={resolve(data.invite ? `auth/signin?invite=${data.invite}` : 'auth/signin')}>
			Sign in
		</Link>
	</p>
</div>
