<script lang="ts">
	// Components
	import { FormMessage, TextInput } from '#lib/components/forms/index.ts';
	import { Button, Heading } from 'flowbite-svelte';

	// Form Data
	const { form } = $props();

	const formErrors = $derived(form && 'errors' in form ? form.errors : undefined);
</script>

<svelte:head>
	<title>Create Profile</title>
	<meta name="description" content="Create your PokeDrafter profile" />
</svelte:head>

<form class="flex flex-col space-y-6" method="post">
	<Heading class="text-gray-900 dark:text-white" tag="h3">Create Profile</Heading>

	<FormMessage {form} />

	<div class="mb-6">
		<TextInput
			required
			id="name"
			label="Trainer Name"
			name="name"
			placeholder="Ash Ketchum"
			textError={formErrors?.name}
			value={form?.name}
		/>
	</div>

	<Button class="mb-6 w-full" type="submit">Submit</Button>
</form>
