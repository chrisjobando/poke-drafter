<script lang="ts">
	import { Alert } from 'flowbite-svelte';

	interface IFormMessageProps {
		form?: { success: boolean; message: string } | null;
	}

	const { form }: IFormMessageProps = $props();
</script>

{#if form?.message}
	<Alert color={form.success ? 'green' : 'red'}>{form.message}</Alert>
{/if}
