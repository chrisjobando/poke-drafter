import type { getBoard } from '#lib/server/series/board.ts';

type Board = Awaited<ReturnType<typeof getBoard>>;

export function draftPicks(board: Board, after = 0) {
	return [board.mine, ...board.others]
		.flatMap(({ trainerData, teamPokemonData }) =>
			teamPokemonData
				.filter((pick) => pick.pickNumber > after)
				.map((pick) => ({
					number: pick.pickNumber,
					name: pick.name,
					trainer: trainerData.display_name
				}))
		)
		.sort((a, b) => a.number - b.number);
}

export function reconnectRecap(before: Board, board: Board) {
	if (
		before.gymId !== board.gymId ||
		before.mine.trainerData.id !== board.mine.trainerData.id ||
		before.complete ||
		board.revision <= before.revision
	)
		return;

	const last = before.last?.number ?? 0;
	// Every accepted pick advances the revision once. An undo or host edit breaks that match.
	const onlyPicks = (board.last?.number ?? 0) - last === board.revision - before.revision;
	const picks = onlyPicks ? draftPicks(board, last) : [];
	return { gymId: board.gymId, revision: board.revision, picks };
}
