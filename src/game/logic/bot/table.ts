import type { Rung, Strength } from '../../config';
import { allowedMoves, type Move, noRepeat, type Position, repeatOf, type Trail } from '../xiangqi';
import { evaluateEndgame, evaluateFullGame, material } from './eval';
import { seeded } from './rng';
import { type BotRun, type Keep, movesOf, Search } from './search';

/** The most nodes the game spends on one move anywhere, which phones already run: a boss's `fight` search. */
export const MOVE_BUDGET = 6_000;

interface Limits {
	readonly budget: number;
	readonly maxDepth: number;
	/** How often the bot plays a random move instead of its search's. */
	readonly blunder: number;
	/** Whether the search plays captures on past its depth. */
	readonly quiesce?: boolean;
	/** Scores a position from the view of the side to move; `evaluateEndgame` by default. */
	readonly score?: (pos: Position) => number;
}

/**
 * An endgame bot per Strength. 5 spends what a boss's `fight` does and also gives the endgame hint.
 */
export const STRENGTHS: Readonly<Record<Strength, Limits>> = {
	1: { budget: 400, maxDepth: 1, blunder: 0.35 },
	2: { budget: 1_500, maxDepth: 2, blunder: 0.15 },
	3: { budget: 3_000, maxDepth: 3, blunder: 0 },
	4: { budget: 4_500, maxDepth: 4, blunder: 0 },
	5: { budget: MOVE_BUDGET, maxDepth: 6, blunder: 0 },
};

/**
 * The full-game bot per rung. The endgame table stops near depth 3 on a full board at 3 to 5, so a full game has its
 * own. Depth 4 rarely finishes inside `MOVE_BUDGET`, so only one rung sits above depth 3; the rest step by the random
 * move rate. Only the top rung, which is also the Hint, plays captures on past its depth: without it, it opens with a
 * losing exchange and the first mover loses most games against its equal. It scores with `evaluateFullGame`.
 * `match-ladder` shows that each rung beats the one below.
 */
export const RUNG_LIMITS: Readonly<Record<Rung, Limits>> = {
	1: { budget: 400, maxDepth: 1, blunder: 0.8 },
	2: { budget: 400, maxDepth: 1, blunder: 0.6 },
	3: { budget: 400, maxDepth: 1, blunder: 0.4 },
	4: { budget: 400, maxDepth: 1, blunder: 0.2 },
	5: { budget: 400, maxDepth: 1, blunder: 0 },
	6: { budget: 1_500, maxDepth: 2, blunder: 0.3 },
	7: { budget: 1_500, maxDepth: 2, blunder: 0.2 },
	8: { budget: 1_500, maxDepth: 2, blunder: 0.1 },
	9: { budget: 1_500, maxDepth: 2, blunder: 0 },
	10: { budget: 4_500, maxDepth: 3, blunder: 0.1 },
	11: { budget: 4_500, maxDepth: 3, blunder: 0 },
	12: { budget: MOVE_BUDGET, maxDepth: 4, blunder: 0, quiesce: true, score: evaluateFullGame },
};

/**
 * A bot at `limits` for the side to move: its random move and its search both choose among the allowed moves, and,
 * while not behind on material, keep off a move that draws by repetition if they have another.
 */
function tableBot(
	{ budget, maxDepth, blunder, quiesce, score = evaluateEndgame }: Limits,
	position: Position,
	seed: number,
	trail: Trail,
): BotRun {
	const random = seeded(seed);
	const allowed = allowedMoves(trail, position);
	if (allowed.length === 0)
		throw new Error('The side to move has no legal move the repeat rules allow');
	const shunDraw: Keep = (pos, m) => repeatOf(trail, pos, m) !== 'draw';
	const moves =
		material(position) < 0 || noRepeat(trail) ? allowed : movesOf(position, [shunDraw], allowed);
	if (random() < blunder) {
		const move = moves[Math.floor(random() * moves.length)] as Move;
		return { nodes: 0, step: () => move };
	}
	return new Search(position, budget, maxDepth, random, score, moves, quiesce);
}

/** The endgame bot at `strength` for the side to move; at 5 it is also red's endgame hint. */
export const endgameBot = (
	position: Position,
	strength: Strength,
	seed: number,
	trail: Trail = [],
): BotRun => tableBot(STRENGTHS[strength], position, seed, trail);

/** The full-game bot at `rung` for the side to move; at `TOP_RUNG` it is also red's full-game hint. */
export const matchBot = (position: Position, rung: Rung, seed: number, trail: Trail = []): BotRun =>
	tableBot(RUNG_LIMITS[rung], position, seed, trail);
