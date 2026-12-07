import { parseFen, START_FEN, toFen } from '../logic/xiangqi';
import { SAGA_SIZE } from './chapters';
import { CURRICULUM, type LevelRow } from './curriculum';
import { endgameStrength, type Level, type Rung } from './level-types';
import { MATCH_STAR_MOVES, type MatchPlay, type Odds } from './playout';

export const RUNGS: readonly Rung[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** The strongest rung: it also gives red's Hint in a full game. */
export const TOP_RUNG = RUNGS[RUNGS.length - 1] as Rung;

/** Red moves before a full game ends in a draw: it ends a game that never repeats a position and never mates. */
export const MATCH_MOVE_CAP = 100;

/** The start position less black's `odds`; of two pieces of a kind, the one on file a side goes first. */
function oddsFen(odds: Odds): string {
	const position = parseFen(START_FEN);
	const board = [...position.board];
	for (const kind of odds) {
		const square = board.findIndex((p) => p?.side === 'black' && p.kind === kind);
		if (square < 0) throw new Error(`Black has no ${kind} left to give as odds`);
		board[square] = null;
	}
	return toFen({ ...position, board });
}

/** Full game `id` as `play` says: red, the player, moves first. */
export const matchOf = (id: number, { rung, odds = [] }: MatchPlay): Level => ({
	id,
	kind: 'match',
	fen: odds.length ? oddsFen(odds) : START_FEN,
	goal: { type: 'mate' },
	moveLimit: MATCH_MOVE_CAP,
	minMoves: MATCH_STAR_MOVES,
	bot: rung,
	solution: [],
});

/** The bot's rung on a full game; null on every other level. */
export const matchRung = (level: Level): Rung | null => (level.kind === 'match' ? level.bot : null);

/** The first saga level played out against the bot, with no stored line. */
export const PLAYOUT_FROM = (CURRICULUM.find((r) => r.play) as { id: number }).id;

/** The saga's first play-out brings its round alone; the repeat rules come one level later, their own new thing. */
export const REPEAT_FROM = PLAYOUT_FROM + 1;

/**
 * A round under the repeat rules: a third occurrence of a position draws, a third perpetual check is banned. Every full
 * game, and the endgames from `REPEAT_FROM`.
 */
export const repeatRules = (level: Level): boolean =>
	level.kind === 'match' || (level.kind === 'endgame' && level.id >= REPEAT_FROM);

/** The bot's level on a round played out against the bot, an endgame or a full game; null on a puzzle. */
export const versusBot = (level: Level): Rung | null => endgameStrength(level) ?? matchRung(level);

/** The saga boss's rung: endless starts on it, one step below the next (SPEC §8). */
const ENDLESS_FROM_RUNG = bossRung(CURRICULUM.at(-1));

function bossRung(row: LevelRow | undefined): Rung {
	if (row?.play?.kind !== 'match')
		throw new Error('The last saga level must be a full game: endless starts on its rung');
	return row.play.rung;
}

/** Endless levels in a row on one rung before the next: one a rung would reach the top in a few games. */
const LEVELS_PER_RUNG = 3;

/** The bot's rung on endless level `id`: one step up every 3 levels from the saga boss's rung, flat at the top. */
export const endlessRung = (id: number): Rung =>
	Math.min(
		TOP_RUNG,
		ENDLESS_FROM_RUNG + Math.floor((id - SAGA_SIZE - 1) / LEVELS_PER_RUNG),
	) as Rung;
