<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import {
		DraftDisplay,
		PickCapture,
		PokedexDisplay,
		type Capture
	} from '#lib/components/draft/index.ts';
	import type { IDraft, IOtherTrainer, IPokemon } from '#lib/db/schema/DatabaseTypes.ts';
	import { toPokeApiSlug } from '#lib/utils.ts';
	import { gymPicks } from './drafted.ts';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// Seeded from the server load, then kept current by realtime events until the data reloads
	let draftData = $derived<IDraft | undefined>(data.draftData);
	let trainerPokemonData = $derived<IPokemon[]>(data.trainerPokemonData ?? []);
	let otherTrainerData = $derived<IOtherTrainer[]>(data.otherTrainerData ?? []);
	const drafted = $derived(
		gymPicks(data.trainerData.display_name, trainerPokemonData, otherTrainerData)
	);
	let capture = $state<Capture>();
	const arriving = $derived(capture && drafted.get(toPokeApiSlug(capture.name)));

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
				capture = undefined;
				refreshAll();
			})
			.on(
				'postgres_changes',
				{ event: 'INSERT', schema: 'public', table: 'pokemon' },
				async (payload) => {
					const newPokemon = payload.new as IPokemon;

					// Picks from other gyms don't belong on this board
					if (newPokemon.gym_id !== draftData?.active_gym || !newPokemon.team_id) return;

					if (newPokemon.team_id === data.teamId) {
						// A refresh after submitting can beat the realtime notification.
						if (trainerPokemonData.some((p) => p.id === newPokemon.id)) return;
						trainerPokemonData = [...trainerPokemonData, newPokemon];
						return;
					}

					let owner = otherTrainerData.find((t) => t.trainerTeamId === newPokemon.team_id);
					if (owner) {
						if (owner.teamPokemonData.some((p) => p.id === newPokemon.id)) return;
						otherTrainerData = otherTrainerData.map((trainer) =>
							trainer === owner
								? { ...trainer, teamPokemonData: [...trainer.teamPokemonData, newPokemon] }
								: trainer
						);
					} else {
						// A trainer whose team didn't exist yet when this page loaded
						await refreshAll();
						if (newPokemon.gym_id !== draftData?.active_gym) return;
						owner = otherTrainerData.find((t) =>
							t.teamPokemonData.some((p) => p.id === newPokemon.id)
						);
					}
					if (owner && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
						capture = { name: newPokemon.name, trainer: owner.trainerData.display_name };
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
	<div class="relative grid gap-6">
		<div
			class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-5 @min-[40rem]/app:p-7"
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
				trainerId={data.trainerData.id}
				{drafted}
				onpick={(pick) => (capture = pick)}
				holdOpen={arriving?.mine}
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
		{#if capture && arriving}
			{#key capture.name}
				<PickCapture {capture} onfinish={() => (capture = undefined)} />
			{/key}
		{/if}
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
