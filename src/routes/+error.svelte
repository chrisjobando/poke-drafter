<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Notice } from '@chrisjobando/obando-ui/svelte';
</script>

<div class="ob-surface ob-stack m-auto w-full max-w-md">
	<h1 class="ob-title">Error {page.status}</h1>
	<Notice kind="error">{page.error?.message}</Notice>
	<a href={resolve('/(app)')}>Back to home</a>
</div>
