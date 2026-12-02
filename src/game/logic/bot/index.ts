import { endgameStrength, type Level, type Strength } from '../../config';
import {
	legalMoves,
	type Move,
	type MoveKey,
	outcome,
	type Position,
	parseMoveKey,
} from '../xiangqi';
import { evaluateEndgame } from './eval';
import { Flee } from './flee';
import { seeded } from './rng';
import { type BotRun, Search } from './search';

export { stepFor } from './frame';
export type { BotRun } from './search';

export interface BotOptions {
	/** Ignored on an endgame, which seeds from its start: see `endgameSeed`. */
	seed: number;
	/** Total nodes a `fight` or off-line `line` search may visit; defaults to the style's own. */
	budget?: number | undefined;
}

const FIGHT = { budget: 6_000, maxDepth: 8 };
const OFF_LINE = { budget: 3_000, maxDepth: 3 };

/**
 * An endgame bot per Strength: how deep it looks, the nodes it may spend, and how often it plays a random move
 * instead. 5 spends what a boss's `fight` does, which phones already run, and also gives the endgame hint.
 */
export const STRENGTHS: Record<Strength, { budget: number; maxDepth: number; blunder: number }> = {
	1: { budget: 400, maxDepth: 1, blunder: 0.35 },
	2: { budget: 1_500, maxDepth: 2, blunder: 0.15 },
	3: { budget: 3_000, maxDepth: 3, blunder: 0 },
	4: { budget: 4_500, maxDepth: 4, blunder: 0 },
	5: { budget: FIGHT.budget, maxDepth: 6, blunder: 0 },
};

/**
 * The seed of an endgame's bot or hint after `plies` moves: from its start, not its walked id, so every walk of the
 * bank replays the play-out that proved the start.
 */
export function endgameSeed(fen: string, plies: number): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < fen.length; i++) h = Math.imul(h ^ fen.charCodeAt(i), 0x01000193);
	return (h >>> 0) + plies;
}

/** The endgame bot at `strength` for the side to move; at 5 it is also red's endgame hint. */
export function endgameBot(position: Position, strength: Strength, seed: number): BotRun {
	const { budget, maxDepth, blunder } = STRENGTHS[strength];
	const random = seeded(seed);
	if (random() < blunder) {
		const moves = legalMoves(position);
		const move = moves[Math.floor(random() * moves.length)] as Move;
		return { nodes: 0, step: () => move };
	}
	return new Search(position, budget, maxDepth, random, evaluateEndgame);
}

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
	const strength = endgameStrength(level);
	if (strength) return endgameBot(position, strength, endgameSeed(level.fen, history.length));
	const random = seeded(options.seed);
	if (level.bot === 'flee') return new Flee(position, random);
	const limits = level.bot === 'fight' ? FIGHT : OFF_LINE;
	return new Search(position, options.budget ?? limits.budget, limits.maxDepth, random);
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
