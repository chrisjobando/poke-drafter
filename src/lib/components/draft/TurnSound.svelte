<script lang="ts">
	import { Switch } from '@chrisjobando/obando-ui/svelte';
	import { onMount, untrack } from 'svelte';

	interface Props {
		turns: string[];
	}

	const { turns }: Props = $props();
	const key = 'pokedrafter:turn-sound';
	const alertKey = 'pokedrafter:turn-alerts';
	let enabled = $state(false);
	let warning = $state('');
	let audio: HTMLAudioElement | undefined;
	let previous = untrack(() => turns);
	let alerts = $state(false);
	let asking = $state(false);
	let permission = $state<NotificationPermission | 'unsupported'>();
	let alertWarning = $state('');
	let active: { notification: Notification; slots: string[] } | undefined;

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

	function dismiss() {
		if (!active) return;
		const { notification } = active;
		active = undefined;
		notification.onclick = notification.onerror = null;
		notification.close();
	}

	function rememberAlerts(value: boolean, message = '') {
		alerts = value;
		alertWarning = message;
		if (!value) dismiss();
		try {
			sessionStorage.setItem(alertKey, value ? 'on' : 'off');
		} catch (error) {
			console.warn('Browser alerts setting applies only to this page.', error);
		}
	}

	function checkPermission() {
		permission =
			window.isSecureContext &&
			typeof Notification === 'function' &&
			typeof Notification.requestPermission === 'function'
				? Notification.permission
				: 'unsupported';
		if (alerts && permission !== 'granted') rememberAlerts(false);
	}

	async function enableAlerts() {
		asking = true;
		alertWarning = '';
		try {
			checkPermission();
			if (permission === 'default') permission = await Notification.requestPermission();
			if (asking) {
				rememberAlerts(
					permission === 'granted',
					permission === 'default' ? 'Permission not granted.' : ''
				);
			}
		} catch {
			if (asking) rememberAlerts(false, 'Could not request notification permission.');
		} finally {
			asking = false;
		}
	}

	function notify(slots: string[]) {
		if (!alerts || asking || (!document.hidden && document.hasFocus())) return;
		checkPermission();
		if (permission !== 'granted') return;
		dismiss();
		try {
			const notification = new Notification('PokeDrafter', {
				body: 'It’s your turn to pick.',
				silent: true
			});
			active = { notification, slots };
			notification.onclick = () => {
				window.focus();
				dismiss();
			};
			notification.onerror = () => rememberAlerts(false, 'Could not show browser alerts.');
		} catch {
			rememberAlerts(false, 'Could not show browser alerts.');
		}
	}

	onMount(() => {
		try {
			enabled = sessionStorage.getItem(key) === 'on';
			alerts = sessionStorage.getItem(alertKey) === 'on';
		} catch (error) {
			console.warn('Turn preferences are unavailable.', error);
		}
		checkPermission();
		return () => {
			asking = false;
			dismiss();
			stop();
		};
	});

	$effect(() => {
		// Compare actual pick slots, not revisions: renames and refreshes are silent.
		const next = turns;
		const added = next.filter((slot) => !previous.includes(slot));
		previous = next;
		if (active && !active.slots.some((slot) => next.includes(slot))) dismiss();
		if (added.length) {
			untrack(() => {
				if (enabled) void ping();
				notify(added);
			});
		}
	});
</script>

<svelte:window
	onfocus={() => {
		dismiss();
		checkPermission();
	}}
	onpagehide={dismiss}
/>

<details class="min-w-0 text-sm">
	<summary class="cursor-pointer py-3 font-heading font-semibold text-focus">
		Turn alerts{#if enabled || alerts}<span class="font-normal text-muted">
				· {enabled && alerts ? 'Both on' : enabled ? 'Sound on' : 'Alerts on'}
			</span>{/if}
	</summary>
	<div class="grid gap-1">
		<div class="flex flex-wrap gap-x-4">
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
			<Switch
				label="Browser alerts"
				title="Notify me of new turns while this tab is open in the background"
				checked={alerts || asking}
				disabled={!permission || permission === 'unsupported' || permission === 'denied' || asking}
				onchange={(event) => {
					if (!event.currentTarget.checked) return rememberAlerts(false);
					void enableAlerts();
				}}
			/>
		</div>
		{#if warning}<span class="text-muted" role="status">{warning}</span>{/if}
		<span class="text-muted empty:hidden" role="status">
			{#if asking}
				Waiting for notification permission…
			{:else if permission === 'unsupported'}
				Browser alerts aren’t available here.
			{:else if permission === 'denied'}
				Alerts blocked. Allow notifications in site settings.
			{:else if alertWarning}
				{alertWarning}
			{:else if alerts}
				Keep this tab open for alerts while you’re away.
			{/if}
		</span>
	</div>
</details>
