<script lang="ts">
	import { Notice } from '@chrisjobando/obando-ui/svelte';

	interface IFormMessageProps {
		form?: { success: boolean; message: string } | null;
	}

	const { form }: IFormMessageProps = $props();
</script>

{#if form?.message}
	<Notice kind={form.success ? 'success' : 'error'}>{form.message}</Notice>
{/if}
