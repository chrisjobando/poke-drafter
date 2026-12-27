<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, Link, TextField } from '@chrisjobando/obando-ui/svelte';
	import { createAuthSubmission } from '#lib/components/forms/authSubmission.svelte.ts';
	import { FormMessage, SocialAuth } from '#lib/components/forms/index.ts';
	import type { PageProps } from './$types';

	const { form, data }: PageProps = $props();
	const submission = createAuthSubmission();
</script>

<svelte:head>
	<title>Sign in | PokeDrafter</title>
	<meta name="description" content="Sign in to PokeDrafter" />
</svelte:head>

<div class="auth-form">
	<div class="grid gap-2">
		<h1>Welcome back</h1>
		<p>
			{data.invite
				? 'Sign in to review your invitation. You’ll choose whether to join.'
				: 'Sign in to host a series or rejoin your group.'}
		</p>
	</div>
	<FormMessage form={data.oauthNotice} />
	<SocialAuth invite={data.invite} />
	<p class="text-center text-sm">Or sign in with email</p>
	<form class="grid gap-5" method="post" use:enhance={submission.submit}>
		{#if !submission.pending}
			<FormMessage form={submission.failure ?? form} />
		{/if}
		<TextField
			label="Email address"
			id="email"
			type="email"
			name="email"
			autocomplete="email"
			placeholder="trainer@example.com"
			required
			value={form?.email}
			error={form?.errors?.email}
		/>
		<TextField
			label="Password"
			id="password"
			type="password"
			name="password"
			autocomplete="current-password"
			required
			error={form?.errors?.password}
		/>
		<Button type="submit" class="mt-1" busy={submission.pending}>
			{submission.pending ? 'Signing in…' : 'Sign in'}
		</Button>
	</form>
	<Link
		class="justify-self-center text-sm"
		href={resolve(
			data.invite ? `auth/forgot-password?invite=${data.invite}` : 'auth/forgot-password'
		)}
	>
		Forgot password?
	</Link>
	<p class="text-center text-sm">
		New trainer? <Link
			href={resolve(data.invite ? `auth/signup?invite=${data.invite}` : 'auth/signup')}
		>
			Create an account
		</Link>
	</p>
</div>
