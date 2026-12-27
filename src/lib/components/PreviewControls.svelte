<script lang="ts">
	import { beforeNavigate, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { selectionMotion } from '@chrisjobando/obando-ui/refined';
	import { Button, Link, Select, Switch } from '@chrisjobando/obando-ui/svelte';
	import { untrack } from 'svelte';

	interface PreviewState {
		trainer: string | null;
		trainers: { value: string; label: string }[];
		series: string | null;
		gym: string | null;
		canInvite: boolean;
		canSimulate: boolean;
		activeTrainer: string | null;
		paused: boolean;
		complete: boolean;
	}

	type Command = 'switch' | 'invite' | 'step';
	let preview = $state<PreviewState | null>(null);
	let trainer = $state('guest');
	let autoplay = $state(false);
	let busy = $state(false);
	let error = $state('');
	let message = $state('');
	let session: ReturnType<typeof createSession> | undefined;
	// Kit replaces URL/params objects during invalidation. Only changed primitive
	// values should tear down the session, not a fresh object for the same route.
	const route = $derived(page.url.href);
	const series = $derived(page.params.seriesId);
	const gym = $derived(page.params.gymId);
	const options = $derived([
		{ value: 'guest', label: 'Guest · public screens' },
		...(preview?.trainers ?? [])
	]);
	const canStep = $derived(!!preview?.canSimulate && !preview.paused && !preview.complete);
	const nextTrainer = $derived(
		preview?.trainers.find((entry) => entry.value === preview?.activeTrainer)?.label ??
			preview?.activeTrainer
	);
	const status = $derived(
		!preview
			? 'Loading preview…'
			: preview.complete
				? 'Draft complete'
				: preview.paused
					? 'Draft paused'
					: nextTrainer
						? `Next: ${nextTrainer}${preview.activeTrainer === preview.trainer ? ' · your turn' : ''}`
						: preview.gym
							? 'Waiting for the draft to start'
							: preview.series
								? preview.canInvite
									? 'Series lobby · add sample trainers to get started.'
									: 'Series lobby · open a gym to try drafting.'
								: 'Open a series lobby or gym to try group actions.'
	);

	function createSession(route: string, series?: string, gym?: string) {
		let disposed = false;
		let running = false;
		let automatic = false;
		let controller: AbortController | undefined;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const context = { ...(series ? { series } : {}), ...(gym ? { gym } : {}) };
		const query = new URLSearchParams(context);
		const current = () => !disposed && page.url.href === route;

		function stopAutoplay() {
			autoplay = false;
			clearTimeout(timer);
			timer = undefined;
			if (automatic) controller?.abort();
		}

		function schedule() {
			clearTimeout(timer);
			if (current() && autoplay && !running) {
				timer = setTimeout(() => void run(undefined, true), 1500);
			}
		}

		async function request<T>(url: string, signal: AbortSignal, body?: object): Promise<T> {
			const response = await fetch(url, {
				signal,
				cache: 'no-store',
				...(body
					? {
							method: 'POST',
							headers: { 'Content-Type': 'application/json' },
							body: JSON.stringify(body)
						}
					: {})
			});
			const data = await response.json();
			if (!response.ok)
				throw new Error(data.message ?? `Preview request failed (${response.status}).`);
			return data as T;
		}

		async function refresh(signal: AbortSignal) {
			const next = await request<PreviewState>(`/_preview/state?${query}`, signal);
			if (!current() || signal.aborted) return;
			if (preview && next.trainer !== preview.trainer) stopAutoplay();
			preview = next;
			trainer = next.trainer ?? 'guest';
		}

		async function run(command?: Command, auto = false, selectedTrainer?: string) {
			if (!current() || running || (auto && !autoplay)) return;
			clearTimeout(timer);
			running = true;
			automatic = auto;
			busy = true;
			error = '';
			if (!auto) message = '';
			const active = new AbortController();
			controller = active;
			try {
				if (!command) {
					await refresh(active.signal);
					if (
						!auto ||
						!autoplay ||
						!current() ||
						active.signal.aborted ||
						!preview?.canSimulate ||
						preview.paused ||
						preview.complete
					)
						return;
					command = 'step';
				}
				if (!current() || active.signal.aborted || (auto && !autoplay)) return;
				const result = await request<{ message: string }>('/_preview', active.signal, {
					...context,
					command,
					...(command === 'switch' ? { trainer: selectedTrainer } : {})
				});
				if (!current() || active.signal.aborted) return;
				message = result.message;
				if (command === 'switch') {
					location.assign(
						selectedTrainer === 'guest' ? resolve('/(app)') : resolve('/(app)/series')
					);
					return;
				}
				await invalidateAll();
				if (current() && !active.signal.aborted) await refresh(active.signal);
			} catch (cause) {
				if (!current() || active.signal.aborted) return;
				error = cause instanceof Error ? cause.message : String(cause);
				stopAutoplay();
				trainer = preview?.trainer ?? 'guest';
			} finally {
				running = false;
				automatic = false;
				if (current()) {
					busy = false;
					schedule();
				}
			}
		}

		return {
			run,
			stopAutoplay,
			toggle(enabled: boolean) {
				if (!enabled) stopAutoplay();
				else {
					autoplay = true;
					schedule();
				}
			},
			dispose() {
				disposed = true;
				stopAutoplay();
				controller?.abort();
			}
		};
	}

	beforeNavigate(({ from, to }) => {
		if (!to || from?.url.href !== to.url.href) session?.stopAutoplay();
	});

	// Own the network session by URL. These are remote-result resets, not derived values;
	// untrack keeps response updates from recreating the session and its timer.
	$effect(() => {
		const context = { route, series, gym };
		return untrack(() => {
			preview = null;
			error = '';
			message = '';
			autoplay = false;
			const next = createSession(context.route, context.series, context.gym);
			session = next;
			void next.run();
			return () => next.dispose();
		});
	});

	// Real picks and lobby actions update page data without changing the route.
	$effect(() => {
		void page.data;
		untrack(() => void session?.run());
	});
</script>

<aside
	aria-labelledby="local-preview-heading"
	data-preview-controls
	class="border-b border-line bg-surface text-sm"
>
	<div class="page-width grid gap-3 py-3">
		<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
			<div>
				<h2 id="local-preview-heading" class="font-heading font-semibold">Local app preview</h2>
				<p class="text-xs text-muted">Isolated sample data · resets when server stops</p>
			</div>
			<Link href={resolve('/(app)/series')} class="inline-flex min-h-11 items-center">
				My series
			</Link>
		</div>
		<div class="flex flex-wrap items-end gap-3">
			<div class="min-w-0 flex-1 basis-48">
				<Select
					{@attach selectionMotion}
					id="preview-trainer"
					label="Browse as"
					bind:value={trainer}
					{options}
					disabled={busy || !preview}
					onchange={(event) => {
						session?.stopAutoplay();
						void session?.run('switch', false, event.currentTarget.value);
					}}
				/>
			</div>
			<Button
				type="button"
				disabled={busy || !preview?.canInvite}
				onclick={() => void session?.run('invite')}
			>
				Add sample trainers
			</Button>
			<Button
				type="button"
				disabled={busy || !canStep || autoplay}
				onclick={() => void session?.run('step')}
			>
				Simulate next pick
			</Button>
		</div>
		<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
			<Switch
				id="preview-autoplay"
				label="Autoplay other trainers"
				checked={autoplay}
				disabled={!preview?.gym || preview.complete || !!error}
				onchange={(event) => session?.toggle(event.currentTarget.checked)}
			/>
			<p role="status" data-preview-status class="text-muted">{status}</p>
		</div>
		{#if error}
			<div role="alert" data-preview-error class="flex flex-wrap items-center gap-3">
				<p>{error}</p>
				<Button type="button" disabled={busy} onclick={() => void session?.run()}>
					Retry preview
				</Button>
			</div>
		{:else if message}
			<p role="status" data-preview-message>{message}</p>
		{/if}
	</div>
</aside>
