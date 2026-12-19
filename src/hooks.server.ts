import { error, redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import { createServerClient } from '@supabase/ssr';

// Interfaces
import type { IOtherTrainer } from '#lib/db/schema/DatabaseTypes.ts';
import type { Database } from '#lib/db/types.ts';
import type { PostgrestError } from '@supabase/supabase-js';

// Show a failed query as an error page instead of treating it as "no data"
function orFail<T>(
	result: { data: T; error: null } | { data: null; error: PostgrestError },
	what: string
): T {
	if (result.error) {
		console.error(result.error);
		throw error(500, `Could not load ${what}.`);
	}

	return result.data;
}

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

		return orFail(
			await event.locals.supabase
				.from('trainers')
				.select('*')
				.eq('auth_id', claims.sub)
				.maybeSingle(),
			'your trainer profile'
		);
	};

	event.locals.getDraft = async () =>
		orFail(
			await event.locals.supabase.from('drafts').select('*').eq('is_active', true).maybeSingle(),
			'the draft'
		);

	event.locals.getTeam = async (activeGym: string, trainerId: string) => {
		const findTeam = async () =>
			orFail(
				await event.locals.supabase
					.from('teams')
					.select('*')
					.eq('trainer_id', trainerId)
					.eq('gym_id', activeGym)
					.maybeSingle(),
				'your team'
			);

		const teamData = await findTeam();

		if (teamData) {
			return teamData;
		}

		const created = await event.locals.supabase
			.from('teams')
			.insert({ gym_id: activeGym, trainer_id: trainerId })
			.select('*')
			.single();

		// unique_violation: another request (e.g. a second tab) created the team first
		const newTeamData =
			created.error?.code === '23505' ? await findTeam() : orFail(created, 'your team');

		if (!newTeamData) {
			throw error(500, 'Could not load your team.');
		}

		return newTeamData;
	};

	event.locals.getTeamPokemon = async (teamId: string) =>
		orFail(
			await event.locals.supabase
				.from('pokemon')
				.select('*')
				.eq('team_id', teamId)
				.order('created_at', { ascending: true }),
			'your team'
		);

	event.locals.getOtherTrainers = async (activeGymId: string, trainerId: string) => {
		// Three flat queries in parallel instead of two per trainer
		const [trainers, teams, pokemon] = await Promise.all([
			event.locals.supabase.from('trainers').select('*').eq('role', 'trainer').neq('id', trainerId),
			event.locals.supabase.from('teams').select('id, trainer_id').eq('gym_id', activeGymId),
			event.locals.supabase
				.from('pokemon')
				.select('*')
				.eq('gym_id', activeGymId)
				.order('created_at', { ascending: true })
		]);

		const teamData = orFail(teams, 'the teams');
		const pokemonData = orFail(pokemon, 'the drafted pokemon');

		return orFail(trainers, 'the other trainers').map((trainerData): IOtherTrainer => {
			// Trainers create their own team when they first load the draft
			const team = teamData.find((t) => t.trainer_id === trainerData.id);

			return {
				trainerData,
				trainerTeamId: team?.id,
				teamPokemonData: team ? pokemonData.filter((p) => p.team_id === team.id) : []
			};
		});
	};
	const response = await resolve(event, {
		filterSerializedResponseHeaders(name) {
			return name === 'content-range' || name === 'x-supabase-api-version';
		}
	});
	// Supabase may already have set Cache-Control while refreshing the session.
	if (
		event.route?.id?.startsWith('/(app)/series') ||
		event.route?.id === '/(app)/join/[code]' ||
		event.url?.searchParams.has('invite')
	) {
		if (!response.headers.get('cache-control')?.includes('no-store'))
			response.headers.set('cache-control', 'private, no-store');
		// Hide invite paths and queries but keep the Origin required for native form posts.
		response.headers.set('referrer-policy', 'strict-origin');
	}
	return response;
};
