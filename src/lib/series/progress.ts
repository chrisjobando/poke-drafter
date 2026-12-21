import type { DraftPick } from '#lib/components/store/pokemonSelectionStore.svelte.ts';
import type { LobbySnapshot } from '#lib/db/schema/SeriesSchema.ts';
import { catalog } from './catalog.ts';

export function seriesProgress(
	{
		members: roster,
		gyms: visits,
		host_id: host,
		status
	}: Pick<LobbySnapshot, 'members' | 'gyms' | 'host_id' | 'status'>,
	viewer: string
) {
	const waiting = status !== 'complete' && visits.every((gym) => gym.completed_at);
	const drafted = waiting ? new Map<string, DraftPick>() : undefined;
	let remaining = catalog.size;
	// The snapshot orders gyms newest first, members by join time and turns by pick number.
	const gyms = visits.map(({ turns, results, ...gym }) => {
		const outcomes = new Map(Object.entries(results));
		const teams = new Map<string, string[]>();
		let current;
		for (const [number, round, seat, speciesId] of turns) {
			const member = roster[seat];
			if (!member) throw new Error('Unknown trainer in series history');
			const { trainer_id: id, display_name: trainer } = member;
			if (speciesId === null) {
				current = { trainer, mine: id === viewer, round, number };
				break;
			}
			const species = catalog.get(speciesId);
			if (!species) throw new Error('Unknown species in series history');
			remaining--;
			const picks = teams.get(id) ?? [];
			picks.push(species.name);
			teams.set(id, picks);
			drafted?.set(species.name, {
				trainer,
				mine: id === viewer,
				round,
				pick: number,
				gym: `Gym ${gym.position}: ${gym.label}`
			});
		}
		return { ...gym, current, teams, outcomes, myResult: outcomes.get(viewer) ?? 'pending' };
	});
	const members = roster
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
				portrait: member.portrait ?? undefined,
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
	return { members, gyms, drafted, remaining };
}

export type SeriesProgress = ReturnType<typeof seriesProgress>;
