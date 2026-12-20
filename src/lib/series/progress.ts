import type { DraftPick } from '#lib/components/store/pokemonSelectionStore.svelte.ts';
import type { Database } from '#lib/db/types.ts';
import { GymOutcome } from '#lib/db/schema/SeriesSchema.ts';
import type { Portrait } from '#lib/db/schema/PortraitSchema.ts';
import { catalog } from './catalog.ts';

type Tables = Database['public']['Tables'];
type Member = Pick<Tables['series_members']['Row'], 'trainer_id' | 'display_name' | 'joined_at'> & {
	portrait?: Portrait | null;
};
type Gym = Pick<
	Tables['series_gyms']['Row'],
	'id' | 'position' | 'label' | 'gym_types' | 'completed_at' | 'paused'
> & {
	series_gym_results: Pick<Tables['series_gym_results']['Row'], 'trainer_id' | 'outcome'>[];
	series_turns: Pick<
		Tables['series_turns']['Row'],
		'trainer_id' | 'species_id' | 'turn_number' | 'round_number'
	>[];
};

export function seriesProgress(roster: Member[], visits: Gym[], viewer: string, host: string) {
	const trainers = new Map(roster.map((m) => [m.trainer_id, m.display_name]));
	const drafted = new Map<string, DraftPick>();
	const gyms = [...visits]
		.sort((a, b) => b.position - a.position)
		.map(({ series_turns, series_gym_results, ...gym }) => {
			const outcomes = new Map(
				series_gym_results.map((r) => [r.trainer_id, GymOutcome.parse(r.outcome)])
			);
			const teams = new Map<string, string[]>();
			let current;
			for (const turn of [...series_turns].sort((a, b) => a.turn_number - b.turn_number)) {
				const trainer = trainers.get(turn.trainer_id);
				if (trainer === undefined) throw new Error('Unknown trainer in series history');
				if (turn.species_id === null) {
					current ??= {
						trainer,
						mine: turn.trainer_id === viewer,
						round: turn.round_number,
						number: turn.turn_number
					};
					continue;
				}
				const species = catalog.get(turn.species_id);
				if (!species) throw new Error('Unknown species in series history');
				const picks = teams.get(turn.trainer_id) ?? [];
				picks.push(species.name);
				teams.set(turn.trainer_id, picks);
				drafted.set(species.name, {
					trainer,
					mine: turn.trainer_id === viewer,
					round: turn.round_number,
					pick: turn.turn_number,
					gym: `Gym ${gym.position}: ${gym.label}`
				});
			}
			return { ...gym, current, teams, outcomes, myResult: outcomes.get(viewer) ?? 'pending' };
		});
	const members = [...roster]
		.sort((a, b) => a.joined_at.localeCompare(b.joined_at))
		.map((member) => {
			const id = member.trainer_id;
			let badges = 0,
				losses = 0,
				pending = 0,
				picks = 0;
			for (const gym of gyms) {
				picks += gym.teams.get(id)?.length ?? 0;
				if (!gym.completed_at) continue;
				const result = gym.outcomes.get(id);
				if (result === 'win') badges++;
				else if (result === 'loss') losses++;
				else pending++;
			}
			return {
				id,
				name: member.display_name,
				portrait: member.portrait,
				host: id === host,
				you: id === viewer,
				badges,
				losses,
				pending,
				picks,
				rank: 0
			};
		})
		.sort((a, b) => b.badges - a.badges);
	for (const [i, member] of members.entries()) {
		const prior = members[i - 1];
		member.rank = prior?.badges === member.badges ? prior.rank : i + 1;
	}
	return { members, gyms, drafted, remaining: catalog.size - drafted.size };
}

export type SeriesProgress = ReturnType<typeof seriesProgress>;
