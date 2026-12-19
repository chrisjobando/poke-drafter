<script lang="ts">
	import { Button, TextField } from '@chrisjobando/obando-ui/svelte';
	import { FormMessage } from '#lib/components/forms/index.ts';

	const { form } = $props();
</script>

<svelte:head>
	<title>Trainer profile | PokeDrafter</title>
	<meta name="description" content="Create your PokeDrafter profile" />
</svelte:head>

<form class="auth-form" method="post">
	<div class="grid gap-2">
		<h1>Trainer profile</h1>
		<p>Choose the name other trainers will see on the board.</p>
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
