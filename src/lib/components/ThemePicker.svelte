<script lang="ts">
	import { RadioGroup } from '@chrisjobando/obando-ui/svelte';
	import { onMount } from 'svelte';

	interface Props {
		compact?: boolean;
	}
	const { compact = false }: Props = $props();
	const uid = $props.id();
	const modes = [
		{
			name: 'system',
			label: 'System',
			title: 'Use system theme',
			path: 'M3 4h18v13H3zM12 17v3m-4 0h8'
		},
		{
			name: 'light',
			label: 'Light',
			title: 'Light mode',
			path: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5'
		},
		{
			name: 'dark',
			label: 'Dark',
			title: 'Dark mode',
			path: 'M21 14A9 9 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z'
		}
	];
	let theme = $state('system');

	function setTheme(mode: string) {
		theme = mode;
		if (mode === 'system') delete document.documentElement.dataset.theme;
		else document.documentElement.dataset.theme = mode;
		try {
			localStorage.setItem('obando-theme', mode);
		} catch (error) {
			console.warn('Theme applies to this page only.', error);
		}
	}

	onMount(() => {
		theme = document.documentElement.dataset.theme ?? 'system';
	});
</script>

{#snippet face(mode: (typeof modes)[number])}
	<span
		class={[
			'flex min-h-11 items-center justify-center gap-2',
			compact ? 'w-5' : 'flex-col py-2 text-sm font-semibold @min-[30rem]/app:flex-row'
		]}
		title={mode.title}
	>
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			width="19"
			height="19"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linejoin="round"
			stroke-linecap="round"
		>
			<path d={mode.path} />
		</svg>
		{#if !compact}<span>{mode.label}</span>{/if}
	</span>
{/snippet}

{#snippet system()}{@render face(modes[0])}{/snippet}
{#snippet light()}{@render face(modes[1])}{/snippet}
{#snippet dark()}{@render face(modes[2])}{/snippet}

<RadioGroup
	class="theme-picker [&>.ob-segments]:grid [&>legend]:sr-only"
	label="Color theme"
	name={`theme-${uid}`}
	segmented
	value={theme}
	options={[
		{ value: 'system', label: 'System', content: system },
		{ value: 'light', label: 'Light', content: light },
		{ value: 'dark', label: 'Dark', content: dark }
	]}
	onchange={(event) => {
		if (event.target instanceof HTMLInputElement) setTheme(event.target.value);
	}}
/>
