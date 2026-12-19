import { TEAM_SIZE } from '#lib/constants.ts';
import { getPokemonDetails } from '#lib/server/pokeapi.ts';
import { flattenEvolutionChain } from '#lib/utils.ts';
import { fail, redirect } from '@sveltejs/kit';

// Interfaces
import type { IDraft, IOtherTrainer, IPokemon, ITrainer } from '#lib/db/schema/DatabaseTypes.ts';
import { fault, success } from '#lib/db/utils.ts';
import type { Actions } from './$types.js';

interface IDraftPageLoadData {
	trainerData: ITrainer;
	draftData?: IDraft;
	otherTrainerData?: IOtherTrainer[];
	teamId?: string;
	trainerPokemonData?: IPokemon[];
}

export const load = async ({
	locals: { getDraft, getOtherTrainers, getTeam, getTeamPokemon, getTrainer }
}): Promise<IDraftPageLoadData> => {
	const [trainerData, draftData] = await Promise.all([getTrainer(), getDraft()]);

	if (!trainerData) {
		throw redirect(307, '/auth/create-profile');
	}

	if (!draftData || !draftData.active_gym) {
		return { trainerData };
	}

	const activeGym = draftData.active_gym;

	const [teamData, otherTrainerData] = await Promise.all([
		getTeam(activeGym, trainerData.id).then(async (team) => ({
			id: team.id,
			pokemon: await getTeamPokemon(team.id)
		})),
		getOtherTrainers(activeGym, trainerData.id)
	]);

	return {
		trainerData,
		draftData,
		teamId: teamData.id,
		otherTrainerData,
		trainerPokemonData: teamData.pokemon
	};
};
export const actions: Actions = {
	previewPokemon: async ({ request }) => {
		const formData = await request.formData();
		const pokemon_name = formData.get('pokemon_name');

		if (typeof pokemon_name !== 'string' || !pokemon_name.trim()) {
			return fail(400, fault('Enter a Pokemon name.'));
		}

		try {
			const selectedPokemon = await getPokemonDetails(pokemon_name);
			return success('', { selectedPokemon });
		} catch (error) {
			console.error(error);
			return fail(400, fault('Error retrieving pokemon data.', { pokemon_name }));
		}
	},
	draftPokemon: async ({ request, locals: { getDraft, getTeam, getTrainer, supabase } }) => {
		const formData = await request.formData();
		const pokemon_name = formData.get('pokemon_name');

		if (typeof pokemon_name !== 'string' || !pokemon_name.trim()) {
			return fail(400, fault('Choose a Pokemon to draft.'));
		}

		const [trainerData, draftData] = await Promise.all([getTrainer(), getDraft()]);

		if (!trainerData) {
			return fail(400, fault('Error retrieving trainer data.'));
		}

		if (!draftData || !draftData.active_gym) {
			return fail(400, fault('Error retrieving draft data.'));
		}

		// Also enforced by the pokemon insert policy; checked here for a clear message
		if (draftData.active_trainer !== trainerData.id) {
			return fail(403, fault('It is not your turn.'));
		}

		const teamData = await getTeam(draftData.active_gym, trainerData.id);

		const { count, error: countError } = await supabase
			.from('pokemon')
			.select('id', { count: 'exact', head: true })
			.eq('team_id', teamData.id);

		if (countError) {
			return fail(500, fault(countError.message));
		}

		if ((count ?? 0) >= TEAM_SIZE) {
			return fail(409, fault('Your team is full.'));
		}

		// One pick per round; also enforced by a trigger on pokemon
		if ((count ?? 0) >= draftData.round_number) {
			return fail(409, fault('You have already picked this round.'));
		}

		// Look the Pokémon up again rather than trusting data from the browser
		let pokemonDetails;

		try {
			pokemonDetails = await getPokemonDetails(pokemon_name);
		} catch (error) {
			console.error(error);
			return fail(502, fault('Error retrieving pokemon data.'));
		}

		const { evolutionFamily, ...details } = pokemonDetails;
		const { error: draftPokemonError } = await supabase.from('pokemon').insert({
			...details,
			evolution_chain: flattenEvolutionChain(evolutionFamily),
			gym_id: draftData.active_gym,
			team_id: teamData.id
		});

		if (draftPokemonError) {
			// Postgres unique_violation: the unique constraint on drafted Pokémon rejected the insert
			if (draftPokemonError.code === '23505') {
				return fail(409, fault('Pokemon already drafted.'));
			}

			// insufficient_privilege: the insert policy rejected it (e.g. the turn just moved on)
			if (draftPokemonError.code === '42501') {
				return fail(403, fault('It is not your turn.'));
			}

			// check_violation: the pick-limit trigger saw another pick land first
			if (draftPokemonError.code === '23514') {
				return fail(409, fault('You have already picked this round.'));
			}

			return fail(500, fault(draftPokemonError.message));
		}
	}
};
