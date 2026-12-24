<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { Accordion, Button, TextField } from '@chrisjobando/obando-ui/svelte';
	import type { getLobby } from '#lib/server/series/lobby.ts';
	import { unconfirmed } from './unconfirmed.ts';

	interface Props {
		lobby: Awaited<ReturnType<typeof getLobby>>;
		pending?: string;
	}

	let { lobby, pending = $bindable() }: Props = $props();
	const busy = $derived(!!pending);
	let removing = $state<string>();
	let archiving = $state(false);
	const guests = $derived(lobby.members.filter((member) => !member.host));
	const submit: SubmitFunction = ({ cancel, formData }) => {
		if (busy) return cancel();
		pending = String(formData.get('command'));
		return async ({ result, update }) => {
			try {
				if (result.type === 'error') {
					await unconfirmed(
						'Could not confirm the change. Refresh the series before trying again.'
					);
					return;
				}
				await update({ reset: false, refreshAll: false });
				if (result.type === 'success' || result.status === 409) {
					removing = undefined;
					archiving = false;
					await invalidate(`series:${lobby.id}`);
				}
			} finally {
				pending = undefined;
			}
		};
	};
</script>

{#snippet management()}
	<div class="ob-stack mt-3">
		{#if !lobby.archived}
			<form class="grid gap-3" method="POST" action="?/manage" use:enhance={submit}>
				<input type="hidden" name="revision" value={lobby.revision} />
				<input type="hidden" name="command" value="rename" />
				<TextField name="name" label="Series name" value={lobby.name} required maxlength={64} />
				<Button variant="secondary" type="submit" disabled={busy} busy={pending === 'rename'}>
					{pending === 'rename' ? 'Renaming…' : 'Rename series'}
				</Button>
			</form>
		{/if}
		{#if lobby.status === 'lobby' && guests.length}
			<h3>Manage roster</h3>
			{#each guests as guest (guest.id)}
				{#if removing === guest.id}
					<form class="grid gap-3" method="POST" action="?/manage" use:enhance={submit}>
						<input type="hidden" name="revision" value={lobby.revision} />
						<input type="hidden" name="command" value="remove" />
						<input type="hidden" name="member" value={guest.id} />
						<p class="wrap-anywhere">
							Remove <strong>{guest.name}</strong>? The current invite will stop working for
							everyone. Other trainers already in the group will stay.
						</p>
						<div class="ob-cluster">
							<Button type="submit" disabled={busy} busy={pending === 'remove'}>
								{pending === 'remove' ? 'Removing trainer…' : 'Confirm removal'}
							</Button>
							<Button
								type="button"
								variant="secondary"
								disabled={busy}
								onclick={() => (removing = undefined)}
							>
								Cancel
							</Button>
						</div>
					</form>
				{:else}
					<div class="ob-cluster justify-between">
						<strong class="min-w-0 wrap-anywhere">{guest.name}</strong>
						<Button
							variant="secondary"
							disabled={busy}
							aria-label={`Remove ${guest.name}`}
							onclick={() => (removing = guest.id)}
						>
							Remove
						</Button>
					</div>
				{/if}
			{/each}
		{:else if lobby.status === 'complete'}
			{#if archiving || lobby.archived}
				<form class="grid gap-3" method="POST" action="?/manage" use:enhance={submit}>
					<input type="hidden" name="revision" value={lobby.revision} />
					<input type="hidden" name="command" value={lobby.archived ? 'restore' : 'archive'} />
					<p>
						{lobby.archived
							? 'Restore this series to everyone’s list. It will stay complete.'
							: 'Move this series to Archived for all trainers? Results and badges stay available.'}
					</p>
					<div class="ob-cluster">
						<Button
							type="submit"
							disabled={busy}
							busy={pending === 'archive' || pending === 'restore'}
						>
							{pending === 'archive'
								? 'Archiving…'
								: pending === 'restore'
									? 'Restoring…'
									: lobby.archived
										? 'Restore series'
										: 'Confirm archive'}
						</Button>
						{#if !lobby.archived}
							<Button
								type="button"
								variant="secondary"
								disabled={busy}
								onclick={() => (archiving = false)}
							>
								Cancel
							</Button>
						{/if}
					</div>
				</form>
			{:else}
				<Button variant="secondary" disabled={busy} onclick={() => (archiving = true)}>
					Archive series
				</Button>
			{/if}
		{/if}
	</div>
{/snippet}

<Accordion items={[{ id: 'manage-series', label: 'Manage series', content: management }]} />
