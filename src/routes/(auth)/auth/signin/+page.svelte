<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, TextField } from '@chrisjobando/obando-ui/svelte';
	import { FormMessage } from '#lib/components/forms/index.ts';

	const { form } = $props();
</script>

<svelte:head>
	<title>Sign in | PokeDrafter</title>
	<meta name="description" content="Sign in to PokeDrafter" />
</svelte:head>

<form class="auth-form" method="post">
	<div class="grid gap-2">
		<h1>Welcome back</h1>
		<p>Sign in to join your draft.</p>
	</div>
	<FormMessage {form} />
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
	<Button type="submit" class="mt-1">Sign in</Button>
	<p class="text-center text-sm">
		New trainer? <a href={resolve('auth/signup')}>Create an account</a>
	</p>
</form>
