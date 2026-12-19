<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, TextField } from '@chrisjobando/obando-ui/svelte';
	import { FormMessage } from '#lib/components/forms/index.ts';

	const { form, data } = $props();
	const errors = $derived(form && !form.success ? form.errors : undefined);
</script>

<svelte:head>
	<title>Create account | PokeDrafter</title>
	<meta name="description" content="Sign up for PokeDrafter" />
</svelte:head>

<form class="auth-form" method="post">
	<h1>Create account</h1>
	{#if data.invite}
		<p class="text-sm">
			Your invitation will be waiting after you confirm your email and choose a trainer name.
		</p>
	{/if}
	<FormMessage {form} />
	{#if !form?.success}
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
		<Button type="submit">Create account</Button>
	{/if}
	<p class="text-center text-sm">
		Already registered? <a
			href={resolve(data.invite ? `auth/signin?invite=${data.invite}` : 'auth/signin')}
		>
			Sign in
		</a>
	</p>
</form>
