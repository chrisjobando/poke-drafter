<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button, Notice, TextField } from '@chrisjobando/obando-ui/svelte';
	import { FormMessage } from '#lib/components/forms/index.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	const lobby = $derived(data.lobby);
	const seriesId = $derived(lobby.id);
	const client = $derived(data.supabase);
	let disconnected = $state(false);
	let feedback = $state('');
	let copyFailed = $state(false);
	let replacing = $state(false);

	async function copy(link: string) {
		try {
			await navigator.clipboard.writeText(link);
			copyFailed = false;
			feedback = 'Invite link copied.';
		} catch {
			copyFailed = true;
			feedback = 'Select the link above and copy it manually.';
		}
	}

	$effect(() => {
		const id = seriesId;
		const supabase = client;
		const refresh = () => invalidate(`series:${id}`);
		const channel = supabase
			.channel(`lobby:${id}`)
			.on(
				'postgres_changes',
				{ event: 'UPDATE', schema: 'public', table: 'series', filter: `id=eq.${id}` },
				refresh
			)
			.subscribe((status) => {
				disconnected = status !== 'SUBSCRIBED';
				if (status === 'SUBSCRIBED') refresh();
			});
		return () => {
			supabase.removeChannel(channel);
		};
	});
</script>

<svelte:head><title>{lobby.name} | PokeDrafter</title></svelte:head>

<div class="grid gap-5">
	<a class="justify-self-start text-sm" href={resolve('/(app)/series')}>← My series</a>
	<div class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-6">
		<p class="draft-status rounded-md py-1 pr-2 text-sm font-semibold">Private series · Lobby</p>
		<h1 class="ob-title">{lobby.name}</h1>
	</div>
	<div class="grid items-start gap-5 md:grid-cols-[1.25fr_1fr]">
		<section class="ob-surface ob-stack">
			<div class="ob-cluster justify-between">
				<h2>Trainers ({lobby.members.length})</h2>
				<Button variant="secondary" onclick={() => invalidate(`series:${lobby.id}`)}>
					Refresh
				</Button>
			</div>
			{#if disconnected}
				<Notice kind="info">
					Live updates are unavailable. Refresh to check for new trainers.
				</Notice>
			{/if}
			<ul class="divide-y divide-line/20">
				{#each lobby.members as member (member.id)}
					<li class="flex items-center gap-3 py-3">
						<span
							class="grid size-10 shrink-0 place-items-center rounded-xl border border-line/40 bg-accent/15 font-heading text-lg font-bold text-focus uppercase"
							aria-hidden="true"
						>
							{member.name[0]}
						</span>
						<strong class="min-w-0 wrap-anywhere">{member.name}{member.you ? ' (you)' : ''}</strong>
						{#if member.host}<span
								class="ml-auto rounded-md bg-amber-100 px-2 py-1 text-sm font-semibold text-amber-950"
							>
								Host
							</span>{/if}
					</li>
				{/each}
			</ul>
		</section>
		<section class="ob-surface ob-stack">
			{#if lobby.inviteUrl}
				<h2>Invite trainers</h2>
				<p class="text-muted">
					Anyone with this link can sign in and join. Share it only with your group.
				</p>
				<TextField
					label="Group invite link"
					value={lobby.inviteUrl}
					readonly
					onclick={(event) => event.currentTarget.select()}
				/>
				<Button onclick={() => lobby.inviteUrl && copy(lobby.inviteUrl)}>Copy invite link</Button>
				{#if feedback}<Notice kind={copyFailed ? 'error' : 'success'}>{feedback}</Notice>{/if}
				<FormMessage {form} />
				{#if data.replaced && !feedback && !replacing}
					<Notice kind="success">Link replaced. The old link no longer works.</Notice>
				{/if}
				{#if replacing}
					<p>
						Replacing the link stops new joins through the old one. Current trainers stay in the
						series.
					</p>
					<form method="POST" action="?/replace" class="ob-cluster">
						<Button type="submit">Replace link</Button>
						<Button variant="secondary" onclick={() => (replacing = false)}>Cancel</Button>
					</form>
				{:else}
					<button
						type="button"
						class="min-h-11 cursor-pointer text-sm font-semibold text-focus underline underline-offset-4"
						onclick={() => (replacing = true)}
					>
						Replace invite link
					</button>
				{/if}
			{:else}
				<h2>Series lobby</h2>
				<p class="text-muted">You’re on the roster. Only the host can manage the group invite.</p>
			{/if}
		</section>
	</div>
</div>
