<script lang="ts">
	import { Button, TextField } from '@chrisjobando/obando-ui/svelte';
	import { FormMessage } from '#lib/components/forms/index.ts';

	import type { PageProps } from './$types';

	const { form, data }: PageProps = $props();
</script>

<svelte:head>
	<title>Trainer profile | PokeDrafter</title>
	<meta name="description" content="Create your PokeDrafter profile" />
</svelte:head>

<form class="auth-form" method="post">
	<div class="grid gap-2">
		<h1>Trainer profile</h1>
		<p>Choose the name your group will see on teams and in the standings.</p>
		{#if data.invite}<p class="text-sm">Next, review your series invitation before joining.</p>{/if}
	</div>
	<FormMessage {form} />
	<TextField
		label="Trainer name"
		id="name"
		name="name"
		autocomplete="nickname"
		required
		maxlength={16}
		hint="Up to 16 characters."
		value={form?.name}
		error={form?.errors?.name}
	/>
	<Button type="submit">Create profile</Button>
</form>
