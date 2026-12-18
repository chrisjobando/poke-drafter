<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { TEAM_SIZE } from '#lib/constants.ts';
	// Components
	import { DraftDisplay, PokedexDisplay, TeamDisplay } from '#lib/components/draft/index.ts';
	import { Button, Heading, P } from 'flowbite-svelte';
	// Stores
	import { createPokemonSelection } from '#lib/components/store/pokemonSelectionStore.svelte.ts';
	// Interfaces
	import type { IDraft, IOtherTrainer, IPokemon } from '#lib/db/schema/DatabaseTypes.ts';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// Seeded from the server load, then kept current by realtime events until the data reloads
	let draftData = $derived<IDraft | undefined>(data.draftData);
	let trainerPokemonData = $derived<IPokemon[]>(data.trainerPokemonData ?? []);
	let otherTrainerData = $derived<IOtherTrainer[]>(data.otherTrainerData ?? []);

	const supabase = $derived(data.supabase);
	// Your turn and you haven't picked yet this round (the realtime insert of your pick ends it)
	const userActive = $derived(
		draftData?.active_trainer === data.trainerData.id &&
			trainerPokemonData.length < Math.min(TEAM_SIZE, draftData.round_number)
	);
	const activeTrainerName = $derived(
		otherTrainerData.find((t) => t.trainerData.id === draftData?.active_trainer)?.trainerData
			.display_name
	);

	const pokemonSelection = createPokemonSelection();

	// Search Results
	$effect(() => {
		if (form?.success && 'selectedPokemon' in form) {
			pokemonSelection.selectedPokemon = form.selectedPokemon;
		}
	});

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
						// Update own team
						trainerPokemonData = [...trainerPokemonData, newPokemon];
					} else if (otherTrainerData.some((t) => t.trainerTeamId === newPokemon.team_id)) {
						// Update the other team that drafted it
						otherTrainerData = otherTrainerData.map((trainer) =>
							trainer.trainerTeamId === newPokemon.team_id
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
	<title>Draft Tool</title>
</svelte:head>

<div class="grid min-h-screen grid-cols-12 gap-5">
	{#if draftData}
		<DraftDisplay {draftData} {otherTrainerData} />
		<TeamDisplay {trainerPokemonData} />
		<PokedexDisplay {activeTrainerName} {pokemonSelection} {userActive} />
	{:else}
		<div class="col-span-10 flex flex-col items-center justify-center gap-2">
			<Heading class="w-auto" tag="h2">No active draft</Heading>
			<P>The board appears here as soon as an admin starts a draft.</P>
		</div>
	{/if}

	<div></div>

	<form action="/auth/signout" class="self-end" method="POST">
		<Button class="w-full rounded-none rounded-tl-lg" type="submit">Sign out</Button>
	</form>
</div>
