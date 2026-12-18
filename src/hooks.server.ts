import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import { createServerClient } from '@supabase/ssr';

// Interfaces
import type { IOtherTrainer } from '#lib/db/schema/DatabaseTypes.ts';
import type { Database } from '#lib/db/types.ts';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.supabase = createServerClient<Database>(
		PUBLIC_SUPABASE_URL,
		PUBLIC_SUPABASE_ANON_KEY,
		{
			cookies: {
				getAll: () => event.cookies.getAll(),
				setAll: (cookiesToSet, headers) => {
					// SvelteKit requires an explicit path; '/' matches the previous behavior
					cookiesToSet.forEach(({ name, value, options }) => {
						event.cookies.set(name, value, { ...options, path: '/' });
					});

					if (Object.keys(headers).length > 0) {
						event.setHeaders(headers);
					}
				}
			}
		}
	);

	// Unlike getSession(), getClaims() verifies the JWT instead of trusting the cookie.
	// Resolve it once, up front: an expired session is refreshed here, while the refreshed cookies
	// can still be written. Root +layout.server.ts then hands those fresh cookies to +layout.ts,
	// whose server-side client can't write cookies and must never refresh a token itself.
	const claimsResult = await event.locals.supabase.auth.getClaims();
	const claims = claimsResult.error || !claimsResult.data ? null : claimsResult.data.claims;

	event.locals.getClaims = async () => claims;

	event.locals.getTrainer = async () => {
		const claims = await event.locals.getClaims();

		if (!claims) {
			// 303 so a signed-out form submission isn't re-POSTed to the sign-in action
			throw redirect(303, '/auth/signin');
		}

		const { data: trainerData } = await event.locals.supabase
			.from('trainers')
			.select('*')
			.eq('auth_id', claims.sub)
			.maybeSingle();

		return trainerData;
	};

	event.locals.getDraft = async () => {
		const { data: draftData } = await event.locals.supabase
			.from('drafts')
			.select('*')
			.eq('is_active', true)
			.maybeSingle();

		return draftData;
	};

	event.locals.getTeam = async (activeGym: string, trainerId: string) => {
		const findTeam = () =>
			event.locals.supabase
				.from('teams')
				.select('*')
				.eq('trainer_id', trainerId)
				.eq('gym_id', activeGym)
				.maybeSingle();

		const { data: teamData } = await findTeam();

		if (teamData) {
			return teamData;
		}

		const { data: newTeamData, error: insertError } = await event.locals.supabase
			.from('teams')
			.insert({ gym_id: activeGym, trainer_id: trainerId })
			.select('*')
			.single();

		// unique_violation: another request (e.g. a second tab) created the team first
		if (insertError?.code === '23505') {
			return (await findTeam()).data;
		}

		return newTeamData;
	};

	event.locals.getTeamPokemon = async (teamId: string) => {
		const { data: pokemonData } = await event.locals.supabase
			.from('pokemon')
			.select('*')
			.eq('team_id', teamId)
			.order('created_at', { ascending: true });

		return pokemonData;
	};

	event.locals.getOtherTrainers = async (activeGymId: string, trainerId: string) => {
		const { data: otherTrainersData } = await event.locals.supabase
			.from('trainers')
			.select('*')
			.eq('role', 'trainer')
			.neq('id', trainerId);

		if (!otherTrainersData) {
			return null;
		}

		const otherTrainersDataArr: IOtherTrainer[] = [];

		for (const otherTrainer of otherTrainersData) {
			// Look up only: trainers create their own team when they first load the draft
			const { data: otherTrainerTeamData } = await event.locals.supabase
				.from('teams')
				.select('*')
				.eq('trainer_id', otherTrainer.id)
				.eq('gym_id', activeGymId)
				.maybeSingle();

			if (!otherTrainerTeamData) {
				otherTrainersDataArr.push({
					teamPokemonData: [],
					trainerData: otherTrainer
				});

				continue;
			}

			const otherTrainerTeamPokemonData = await event.locals.getTeamPokemon(
				otherTrainerTeamData.id
			);

			otherTrainersDataArr.push({
				teamPokemonData: otherTrainerTeamPokemonData ?? [],
				trainerData: otherTrainer,
				trainerTeamId: otherTrainerTeamData.id
			});
		}

		return otherTrainersDataArr;
	};

	return resolve(event, {
		filterSerializedResponseHeaders(name) {
			return name === 'content-range' || name === 'x-supabase-api-version';
		}
	});
};
