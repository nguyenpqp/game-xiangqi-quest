import { blackMovesAt, captureLevelOf, endgameStrength, type Level, matchRung } from '../../config';
import {
	type Move,
	type MoveKey,
	outcome,
	type Piece,
	type Position,
	parseMoveKey,
	type Trail,
} from '../xiangqi';
import { evaluate } from './eval';
import { Flee } from './flee';
import { seeded } from './rng';
import { type BotRun, type Keep, movesOf, Search } from './search';
import { endgameBot, MOVE_BUDGET, matchBot } from './table';

export { stepFor } from './frame';
export type { BotRun } from './search';
export { endgameBot, matchBot, RUNG_LIMITS, STRENGTHS } from './table';

export interface BotOptions {
	/** Ignored on an endgame, which seeds from its start: see `endgameSeed`. A full game passes its own per move. */
	seed: number;
	/** Total nodes a `fight` or off-line `line` search may visit; defaults to the style's own. */
	budget?: number | undefined;
	/** A full game's positions so far, under the repeat rules: the bot never plays a banned move. */
	trail?: Trail | undefined;
}

const FIGHT = { budget: MOVE_BUDGET, maxDepth: 8 };
const OFF_LINE = { budget: 3_000, maxDepth: 3 };

/**
 * The seed of an endgame's bot or hint after `plies` moves: from its start, not its walked id, so every walk of the
 * bank replays the play-out that proved the start.
 */
export function endgameSeed(fen: string, plies: number): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < fen.length; i++) h = Math.imul(h ^ fen.charCodeAt(i), 0x01000193);
	return (h >>> 0) + plies;
}

/** The stored black reply, when `history` is the solution so far and black is to move. */
function storedReply(level: Level, history: readonly MoveKey[]): MoveKey | null {
	const reply = level.solution[history.length];
	if (history.length % 2 === 0 || reply === undefined) return null;
	return history.every((key, i) => key === level.solution[i]) ? reply : null;
}

/**
 * What the root of a saga level's bot keeps, strongest first: no General capture until the level that teaches it,
 * then only the kinds the player has learned (`blackMovesAt`). Each yields when it would leave no move.
 */
function untaughtKeeps(id: number): Keep[] {
	const movers = blackMovesAt(id);
	const keeps: Keep[] = [(pos, m) => movers.has((pos.board[m.from] as Piece).kind)];
	if (id < (captureLevelOf('general') ?? 0)) {
		keeps.unshift((pos, m) => pos.board[m.from]?.kind !== 'general' || !pos.board[m.to]);
	}
	return keeps;
}

/** The black moves a search answers red with. */
export type Replies = (pos: Position) => Move[];

/**
 * The moves black's bot chooses among on puzzle or boss level `id`: the solver and the Hint judge a level against
 * these, not every legal move. An endgame or a full game plays every legal move.
 */
export function repliesAt(id: number): Replies {
	const keeps = untaughtKeeps(id);
	return (pos) => movesOf(pos, keeps);
}

/**
 * Starts the choice of a move for the side to move in `position`: the stored reply while `history`
 * follows the solution, so a player who follows every hint wins; off it, the level's bot style. On a puzzle
 * or boss, black moves only the kinds the player has learned (`blackMovesAt`), and its General captures nothing
 * before the level that teaches it, while it has another move.
 * `history` holds the moves played since the level's start, red first. Throws when the side to
 * move has no legal move: the round is already over.
 */
export function createBot(
	level: Level,
	position: Position,
	history: readonly MoveKey[],
	options: BotOptions,
): BotRun {
	if (outcome(position)) throw new Error('The side to move has no legal move');
	const reply = storedReply(level, history);
	if (reply) {
		const move = parseMoveKey(reply);
		return { nodes: 0, step: () => move };
	}
	const strength = endgameStrength(level);
	if (strength) return endgameBot(position, strength, endgameSeed(level.fen, history.length));
	const rung = matchRung(level);
	if (rung) return matchBot(position, rung, options.seed, options.trail);
	const random = seeded(options.seed);
	const keeps = untaughtKeeps(level.id);
	if (level.bot === 'flee') return new Flee(position, random, keeps);
	const limits = level.bot === 'fight' ? FIGHT : OFF_LINE;
	const budget = options.budget ?? limits.budget;
	return new Search(position, budget, limits.maxDepth, random, evaluate, movesOf(position, keeps));
}

/** Runs `run` to its move in one call: for tests and offline tools, never during play. */
export function runToEnd(run: BotRun): Move {
	for (;;) {
		const move = run.step(10_000);
		if (move) return move;
	}
}

/** Runs the bot to the end in one call: for tests and offline tools, never during play. */
export function chooseMoveSync(
	level: Level,
	position: Position,
	history: readonly MoveKey[],
	options: BotOptions,
): Move {
	return runToEnd(createBot(level, position, history, options));
}
