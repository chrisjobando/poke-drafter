<script lang="ts">
	const { children } = $props();
</script>

<div class="ob-surface auth-panel m-auto">
	<div class="summit" aria-hidden="true"></div>
	{@render children()}
</div>
