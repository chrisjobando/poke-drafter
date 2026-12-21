<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button } from '@chrisjobando/obando-ui/svelte';
	import { oauthProviders } from '#lib/auth.ts';

	interface Props {
		invite?: string | null;
		intent?: 'signin' | 'link';
		connected?: string[];
	}

	const { invite, intent = 'signin', connected = [] }: Props = $props();
	let pending = $state<string | null>(null);
</script>

<svelte:window onpageshow={() => (pending = null)} />

<div class="grid gap-3" role="group" aria-label="Social sign-in">
	{#each oauthProviders as provider (provider.id)}
		{#if connected.includes(provider.id)}
			<p class="text-sm font-semibold">{provider.name} connected</p>
		{:else}
			<form
				method="post"
				action={`${resolve('/(auth)/auth/oauth')}${invite ? `?invite=${invite}` : ''}`}
				onsubmit={() => (pending = provider.id)}
			>
				<input type="hidden" name="provider" value={provider.id} />
				<input type="hidden" name="intent" value={intent} />
				<Button
					type="submit"
					variant="secondary"
					class="w-full"
					busy={pending === provider.id}
					disabled={pending !== null && pending !== provider.id}
				>
					{pending === provider.id
						? 'Connecting…'
						: `${intent === 'link' ? 'Connect' : 'Continue with'} ${provider.name}`}
				</Button>
			</form>
		{/if}
	{/each}
</div>
