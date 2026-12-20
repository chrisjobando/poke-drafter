<script lang="ts">
	import { Switch } from '@chrisjobando/obando-ui/svelte';
	import { onMount, untrack } from 'svelte';

	interface Props {
		turns: string[];
	}

	const { turns }: Props = $props();
	const key = 'pokedrafter:turn-sound';
	let enabled = $state(false);
	let warning = $state('');
	let audio: HTMLAudioElement | undefined;
	let previous = untrack(() => turns);

	function remember(value: boolean) {
		enabled = value;
		try {
			sessionStorage.setItem(key, value ? 'on' : 'off');
		} catch (error) {
			console.warn('Turn sound setting applies only to this page.', error);
		}
	}

	async function ping() {
		const player = (audio ??= new Audio('/dex-ping.wav'));
		player.volume = 0.55;
		player.currentTime = 0;
		try {
			await player.play();
		} catch (error) {
			if (audio !== player) return;
			console.warn('Could not play Dex Ping.', error);
			remember(false);
			warning = 'Sound unavailable. Turn alerts are still visible.';
		}
	}

	function stop() {
		audio?.pause();
		audio = undefined;
	}

	onMount(() => {
		try {
			enabled = sessionStorage.getItem(key) === 'on';
		} catch (error) {
			console.warn('Turn sound preference is unavailable.', error);
		}
		return stop;
	});

	$effect(() => {
		// Compare actual pick slots, not revisions: renames and refreshes are silent.
		const next = turns;
		const newTurn = next.some((slot) => !previous.includes(slot));
		previous = next;
		if (newTurn && untrack(() => enabled)) void ping();
	});
</script>

<div class="grid gap-1 text-sm">
	<Switch
		label="Turn sound"
		title="Dex Ping · This tab only"
		checked={enabled}
		onchange={(event) => {
			warning = '';
			remember(event.currentTarget.checked);
			if (enabled) void ping();
			else stop();
		}}
	/>
	{#if warning}<span class="text-muted" role="status">{warning}</span>{/if}
</div>
