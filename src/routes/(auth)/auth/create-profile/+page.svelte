<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button, TextField } from '@chrisjobando/obando-ui/svelte';
	import { createAuthSubmission } from '#lib/components/forms/authSubmission.svelte.ts';
	import { FormMessage, PortraitEditor } from '#lib/components/forms/index.ts';

	import type { PageProps } from './$types';

	const { form, data }: PageProps = $props();
	const submission = createAuthSubmission({ reset: false });
</script>

<svelte:head>
	<title>Create your trainer | PokeDrafter</title>
	<meta name="description" content="Create your PokeDrafter profile" />
</svelte:head>

<div class="m-auto grid w-full max-w-2xl gap-5">
	<div class="board-banner rounded-2xl border border-line p-6">
		<h1 class="ob-title">Create your trainer</h1>
	</div>
	<form class="ob-surface ob-stack" method="post" use:enhance={submission.submit}>
		{#if !submission.pending}
			<FormMessage form={submission.failure ?? form} />
		{/if}
		<TextField
			label="Trainer name"
			id="name"
			name="name"
			autocomplete="nickname"
			required
			maxlength={16}
			hint="Up to 16 characters. This is the name other trainers will see."
			value={form?.name}
			error={form?.errors?.name}
		/>
		<PortraitEditor initial={form?.portrait} disabled={submission.pending} />
		<p class="text-sm text-muted">
			Keep this look or customize it now. You can change it later in Profile &amp; settings.
		</p>
		{#if data.invite}<p class="text-sm">Next, review your series invitation before joining.</p>{/if}
		<Button type="submit" busy={submission.pending}>
			{submission.pending ? 'Creating trainer…' : 'Start your journey'}
		</Button>
	</form>
</div>
