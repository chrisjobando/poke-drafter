<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button, Notice, TextField } from '@chrisjobando/obando-ui/svelte';
	import { FormMessage, GymSetup } from '#lib/components/forms/index.ts';
	import { GymPreview, PokedexDisplay } from '#lib/components/draft/index.ts';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import { watchSeries } from '#lib/series/realtime.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	const lobby = $derived(data.lobby);
	const seriesId = $derived(lobby.id);
	const client = $derived(data.supabase);
	let disconnected = $state(false);
	let feedback = $state('');
	let copyFailed = $state(false);
	let replacing = $state(false);
	let ending = $state(false);
	const live = $derived(lobby.gyms.find((gym) => !gym.completed_at));
	const history = $derived(lobby.gyms.filter((gym) => gym.completed_at));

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

	$effect(() =>
		watchSeries(
			client,
			seriesId,
			() => lobby.revision,
			(offline) => (disconnected = offline)
		)
	);
</script>

<svelte:head><title>{lobby.name} | PokeDrafter</title></svelte:head>

<div class="grid gap-5">
	<a class="justify-self-start text-sm" href={resolve('/(app)/series')}>← My series</a>
	<div class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-6">
		<p class="draft-status rounded-md py-1 pr-2 text-sm font-semibold">
			Private series · {lobby.status === 'lobby'
				? 'Lobby'
				: lobby.status === 'complete'
					? 'Complete'
					: live
						? 'Drafting'
						: 'Between gyms'}
		</p>
		<h1 class="ob-title">{lobby.name}</h1>
	</div>
	<FormMessage {form} />
	{#if live}
		<a
			class="ob-surface ob-cluster justify-between"
			href={resolve('/(app)/series/[seriesId]/gyms/[gymId]', { seriesId, gymId: live.id })}
		>
			<strong class="wrap-anywhere">Gym {live.position} · {live.label}</strong>
			Open live draft →
		</a>
	{/if}
	<div class="grid items-start gap-5 @min-[64rem]/app:grid-cols-[1fr_1.25fr]">
		<section class="ob-surface ob-stack">
			<div class="ob-cluster justify-between">
				<h2>Trainers ({lobby.members.length})</h2>
				<Button variant="secondary" onclick={() => invalidate(`series:${lobby.id}`)}>
					Refresh
				</Button>
			</div>
			{#if disconnected}
				<Notice kind="info">
					Live updates are unavailable. Refresh to check the roster and gym settings.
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
			{#if lobby.waiting}
				<div class="border-t border-line/30 pt-4">
					<div class="ob-cluster justify-between">
						<h2>Draft rules</h2>
						<strong class="text-sm text-focus">{lobby.remaining} species available</strong>
					</div>
					<p class="mt-2 text-sm">
						{TEAM_SIZE} picks per trainer. The order is shuffled for each gym and reverses every round.
						A species can only be picked once in the series. Evolutions count separately.
					</p>
				</div>
			{/if}
			{#if lobby.inviteUrl}
				<h2 class="border-t border-line/30 pt-4">Invite trainers</h2>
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
			{/if}
		</section>
		<section class="ob-surface ob-stack min-w-0">
			{#if lobby.waiting && !lobby.isHost}
				<GymPreview preview={lobby.preview} position={history.length + 1} />
			{/if}
			{#if history.length}
				<h2>Gym results</h2>
				{#each history as gym (gym.id)}
					<a
						class="wrap-anywhere"
						href={resolve('/(app)/series/[seriesId]/gyms/[gymId]', { seriesId, gymId: gym.id })}
					>
						Gym {gym.position} · {gym.label}
					</a>
				{/each}
			{:else if live}
				<h2>Roster locked</h2>
				<p class="text-muted">All six rounds are saved. Open the live draft to follow each pick.</p>
			{/if}
			{#if lobby.isHost && lobby.waiting}
				{#if lobby.members.length < 2}
					<p class="text-muted">
						At least two trainers are needed. Share the invite to get started.
					</p>
				{:else if lobby.remaining < lobby.needed}
					<Notice kind="info">
						{lobby.remaining} species remain. A new gym needs {lobby.needed}.
					</Notice>
				{/if}
				{#key `${seriesId}:${history.length}`}
					<GymSetup
						{seriesId}
						revision={lobby.revision}
						preview={lobby.preview}
						first={!history.length}
						canStart={lobby.members.length >= 2 && lobby.remaining >= lobby.needed}
						errors={form && !form.success ? form.errors : undefined}
					/>
				{/key}
				{#if history.length}
					{#if ending}
						<form method="POST" action="?/finish" class="ob-stack">
							<input type="hidden" name="revision" value={lobby.revision} />
							<p>Results will stay available, but no more gyms can start.</p>
							<div class="ob-cluster">
								<Button type="submit">Confirm end</Button>
								<Button type="button" variant="secondary" onclick={() => (ending = false)}>
									Cancel
								</Button>
							</div>
						</form>
					{:else}
						<Button variant="secondary" onclick={() => (ending = true)}>End series</Button>
					{/if}
				{/if}
			{/if}
		</section>
	</div>
	{#if lobby.waiting}
		<section class="grid min-w-0 gap-3">
			<div class="ob-cluster justify-between">
				<h2>Prepare your picks</h2>
				<p class="text-sm text-muted">Star favorites for your turn. No species are reserved.</p>
			</div>
			{#key seriesId}
				<PokedexDisplay
					active
					readOnly
					trainerId={lobby.viewerId}
					drafted={lobby.drafted}
					scouting={lobby.preview}
					preview={form?.success && 'selectedPokemon' in form ? form.selectedPokemon : undefined}
				/>
			{/key}
		</section>
	{/if}
</div>
