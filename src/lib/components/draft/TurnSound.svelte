<script lang="ts">
	import { Dropdown, Switch } from '@chrisjobando/obando-ui/svelte';
	import { onMount, untrack } from 'svelte';

	interface Props {
		turns: string[];
		current?: boolean;
	}

	const { turns, current = true }: Props = $props();
	const uid = $props.id();
	const key = 'pokedrafter:turn-sound';
	const alertKey = 'pokedrafter:turn-alerts';
	let enabled = $state(false);
	let warning = $state('');
	let audio: HTMLAudioElement | undefined;
	let previous = untrack(() => turns);
	let alerts = $state(false);
	const status = $derived(
		enabled && alerts ? 'Both on' : enabled ? 'Sound on' : alerts ? 'Alerts on' : ''
	);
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
		// Keep the last authoritative slots until the highest known revision arrives.
		// Comparing an intermediate reconnect snapshot would announce an already-paused turn.
		if (!current) {
			dismiss();
			return;
		}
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

{#snippet content()}
	<div class="grid gap-2 pt-1">
		<div class="grid divide-y divide-line/30">
			<div class="grid gap-1 pb-3">
				<Switch
					label="Turn sound"
					title="Dex Ping · This tab only"
					aria-describedby="{uid}-sound-help"
					checked={enabled}
					onchange={(event) => {
						warning = '';
						remember(event.currentTarget.checked);
						if (enabled) void ping();
						else stop();
					}}
				/>
				<p id="{uid}-sound-help" class="text-xs text-muted">Dex Ping · This tab only</p>
				{#if warning}<p class="text-muted" role="status">{warning}</p>{/if}
			</div>
			<div class="grid gap-1 pt-3">
				<Switch
					label="Browser alerts"
					title="Notify me of new turns while this tab is open in the background"
					aria-describedby="{uid}-alerts-help"
					checked={alerts || asking}
					disabled={!permission ||
						permission === 'unsupported' ||
						permission === 'denied' ||
						asking}
					onchange={(event) => {
						if (!event.currentTarget.checked) return rememberAlerts(false);
						void enableAlerts();
					}}
				/>
				<p id="{uid}-alerts-help" class="text-xs text-muted">
					New turns while this tab is in the background. Keep it open.
				</p>
				<p class="text-muted empty:hidden" role="status">
					{#if asking}
						Waiting for permission…
					{:else if permission === 'unsupported'}
						Browser alerts aren’t available here.
					{:else if permission === 'denied'}
						Alerts blocked. Allow notifications in site settings.
					{:else if alertWarning}
						{alertWarning}
					{/if}
				</p>
			</div>
		</div>
	</div>
{/snippet}

<div class="relative z-10 min-w-0 text-sm">
	<p class="min-h-4 text-xs text-muted" role="status">{status}</p>
	<Dropdown label="Turn alerts" chevron variant="secondary">
		{@render content()}
	</Dropdown>
</div>
