<script lang="ts">
	import { resolve } from '$app/paths';
	// Component
	import { EmailInput, FormMessage, PasswordInput } from '#lib/components/forms/index.ts';
	import { Button, Heading } from 'flowbite-svelte';

	// Form Data
	const { form } = $props();

	const formErrors = $derived(form && 'errors' in form ? form.errors : undefined);
</script>

<svelte:head>
	<title>Sign In</title>
	<meta name="description" content="Sign in to PokeDrafter" />
</svelte:head>

<form class="flex flex-col space-y-6" method="post">
	<Heading class="text-gray-900 dark:text-white" tag="h3">Sign in</Heading>

	<FormMessage {form} />

	<div class="mb-6">
		<EmailInput emailError={formErrors?.email} value={form?.email} />
	</div>

	<div class="mb-6">
		<PasswordInput
			id="password"
			label="Password"
			name="password"
			passwordError={formErrors?.password}
		/>
	</div>

	<Button class="mb-6 w-full" type="submit">Submit</Button>

	<div class="text-sm font-medium text-gray-500 dark:text-gray-300">
		Not registered? <a
			href={resolve('auth/signup')}
			class="text-primary-700 hover:underline dark:text-primary-500"
		>
			Create account
		</a>
	</div>
</form>
