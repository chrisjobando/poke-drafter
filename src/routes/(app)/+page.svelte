<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import { DraftDisplay, PokedexDisplay } from '#lib/components/draft/index.ts';
	import type { IDraft, IOtherTrainer, IPokemon } from '#lib/db/schema/DatabaseTypes.ts';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// Seeded from the server load, then kept current by realtime events until the data reloads
	let draftData = $derived<IDraft | undefined>(data.draftData);
	let trainerPokemonData = $derived<IPokemon[]>(data.trainerPokemonData ?? []);
	let otherTrainerData = $derived<IOtherTrainer[]>(data.otherTrainerData ?? []);

	const supabase = $derived(data.supabase);
	const teamFull = $derived(trainerPokemonData.length >= TEAM_SIZE);
	const userActive = $derived(
		draftData?.active_trainer === data.trainerData.id &&
			!teamFull &&
			trainerPokemonData.length < draftData.round_number
	);
	const activeTrainerName = $derived(
		otherTrainerData.find((t) => t.trainerData.id === draftData?.active_trainer)?.trainerData
			.display_name
	);

	// Subscriptions
	$effect(() => {
		const draftChannel = supabase
			.channel('draft-channel')
			.on('postgres_changes', { event: '*', schema: 'public', table: 'drafts' }, (payload) => {
				const changed = payload.new as Partial<IDraft>;

				// Same draft and gym: a new turn or round, so the board itself is still current
				if (
					payload.eventType === 'UPDATE' &&
					changed.is_active &&
					changed.id === draftData?.id &&
					changed.active_gym === draftData?.active_gym
				) {
					draftData = changed as IDraft;
					return;
				}

				// Some other inactive draft changed
				if (payload.eventType !== 'DELETE' && !changed.is_active && changed.id !== draftData?.id) {
					return;
				}

				// A draft started or ended, or the gym changed: reload teams for the new board
				refreshAll();
			})
			.on(
				'postgres_changes',
				{ event: 'INSERT', schema: 'public', table: 'pokemon' },
				(payload) => {
					const newPokemon = payload.new as IPokemon;

					// Picks from other gyms don't belong on this board
					if (newPokemon.gym_id !== draftData?.active_gym) return;

					if (newPokemon.team_id === data.teamId) {
						// A refresh after submitting can beat the realtime notification.
						if (trainerPokemonData.some((p) => p.id === newPokemon.id)) return;
						trainerPokemonData = [...trainerPokemonData, newPokemon];
					} else if (otherTrainerData.some((t) => t.trainerTeamId === newPokemon.team_id)) {
						// Update the other team that drafted it
						otherTrainerData = otherTrainerData.map((trainer) =>
							trainer.trainerTeamId === newPokemon.team_id &&
							!trainer.teamPokemonData.some((p) => p.id === newPokemon.id)
								? { ...trainer, teamPokemonData: [...trainer.teamPokemonData, newPokemon] }
								: trainer
						);
					} else {
						// A trainer whose team didn't exist yet when this page loaded
						refreshAll();
					}
				}
			)
			.subscribe();

		return () => {
			supabase.removeChannel(draftChannel);
		};
	});
</script>

<svelte:head>
	<title>Draft board | PokeDrafter</title>
</svelte:head>

<nav class="mb-4 flex flex-wrap gap-5 text-sm" aria-label="Draft navigation">
	<strong aria-current="page">Draft board</strong>
	<a href={resolve('/(app)/series')} data-sveltekit-preload-data="off">My series</a>
</nav>

{#if draftData}
	<div class="grid gap-6">
		<div
			class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-5 sm:p-7"
		>
			<h1 class="ob-title">Draft board</h1>
			<p
				class="draft-status max-w-full rounded-md py-1 pr-2 font-medium wrap-anywhere"
				role="status"
			>
				Round {draftData.round_number} ·
				{#if userActive}
					Your pick
				{:else if teamFull}
					Your team is complete
				{:else if activeTrainerName}
					{activeTrainerName} is picking
				{:else}
					Waiting for the next turn
				{/if}
			</p>
		</div>
		{#key draftData.active_gym}
			<PokedexDisplay
				active={userActive}
				preview={form?.success && 'selectedPokemon' in form ? form.selectedPokemon : undefined}
				message={form && !form.success ? form.message : undefined}
			/>
		{/key}
		<DraftDisplay
			activeTrainer={draftData.active_trainer}
			{otherTrainerData}
			{trainerPokemonData}
			trainerName={data.trainerData.display_name}
			{userActive}
			{teamFull}
		/>
	</div>
{:else}
	<section class="ob-surface auth-panel m-auto">
		<div class="summit min-h-32 min-[46rem]:min-h-96" aria-hidden="true"></div>
		<div class="auth-form">
			<h1 class="ob-title">No active draft</h1>
			<p>
				Welcome, {data.trainerData.display_name}. The board will appear here when an admin starts a
				draft.
			</p>
		</div>
	</section>
{/if}
