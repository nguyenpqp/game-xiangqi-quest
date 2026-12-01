import type { Level } from '../../config';
import { type Move, type MoveKey, outcome, type Position, parseMoveKey } from '../xiangqi';
import { Flee } from './flee';
import { seeded } from './rng';
import { type BotRun, Search } from './search';

export { stepFor } from './frame';
export type { BotRun } from './search';

export interface BotOptions {
	seed: number;
	/** Total nodes a `fight` or off-line `line` search may visit; defaults to the style's own. */
	budget?: number | undefined;
}

const FIGHT = { budget: 6_000, maxDepth: 8 };
const OFF_LINE = { budget: 3_000, maxDepth: 3 };

/** The stored black reply, when `history` is the solution so far and black is to move. */
function storedReply(level: Level, history: readonly MoveKey[]): MoveKey | null {
	const reply = level.solution[history.length];
	if (history.length % 2 === 0 || reply === undefined) return null;
	return history.every((key, i) => key === level.solution[i]) ? reply : null;
}

/**
 * Starts the choice of a move for the side to move in `position`: the stored reply while `history`
 * follows the solution, so a player who follows every hint wins; off it, the level's bot style.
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
	const random = seeded(options.seed);
	if (level.bot === 'flee') return new Flee(position, random);
	const limits = level.bot === 'fight' ? FIGHT : OFF_LINE;
	return new Search(position, options.budget ?? limits.budget, limits.maxDepth, random);
}

/** Runs the bot to the end in one call: for tests and offline tools, never during play. */
export function chooseMoveSync(
	level: Level,
	position: Position,
	history: readonly MoveKey[],
	options: BotOptions,
): Move {
	const run = createBot(level, position, history, options);
	for (;;) {
		const move = run.step(10_000);
		if (move) return move;
	}
}
