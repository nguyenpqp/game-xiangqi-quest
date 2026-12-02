import { describe, expect, it, vi } from 'vitest';
import { MATCH_LEVELS, matchLevel } from '../../config';
import { applyMove, legalMoves, type Move, moveKey, parseFen, START_FEN } from '../xiangqi';
import { MIDDLE_GAME } from './fixtures';
import { type BotRun, createBot, MATCH, matchBot, runToEnd } from './index';

// Counts the positions the bot creates, apart from its own `nodes` field.
const created = vi.hoisted(() => ({ count: 0 }));
vi.mock('../xiangqi', async (importOriginal) => {
	const real = await importOriginal<typeof import('../xiangqi')>();
	return {
		...real,
		applyMove: (...args: Parameters<typeof real.applyMove>) => {
			created.count++;
			return real.applyMove(...args);
		},
	};
});

/** The most nodes the game spends on one move anywhere: the boss's `fight` budget. */
const CEILING = 6_000;

function inSlices(run: BotRun, slice: number): string {
	for (;;) {
		const move = run.step(slice);
		if (move) return moveKey(move);
	}
}

describe('the full-game bot', () => {
	it.each(MATCH_LEVELS)('at level %i gives a legal move on the full board', (d) => {
		const start = parseFen(START_FEN);
		const black = applyMove(start, legalMoves(start)[0] as Move).position;
		const move = runToEnd(matchBot(black, d, 1));
		expect(legalMoves(black).map(moveKey)).toContain(moveKey(move));
	});

	// A phone spends at most this many nodes on a move; a bigger budget would freeze the board for seconds.
	it.each(MATCH_LEVELS)('at level %i never creates more positions than its budget', (d) => {
		created.count = 0;
		runToEnd(matchBot(parseFen(MIDDLE_GAME), d, 2));
		expect(created.count).toBeLessThanOrEqual(MATCH[d].budget);
		expect(MATCH[d].budget).toBeLessThanOrEqual(CEILING);
	});

	it('plays the same move from the same seed, and another game from another seed', () => {
		const start = parseFen(MIDDLE_GAME);
		expect(moveKey(runToEnd(matchBot(start, 1, 5)))).toBe(moveKey(runToEnd(matchBot(start, 1, 5))));
		const moves = new Set(
			Array.from({ length: 12 }, (_, seed) => moveKey(runToEnd(matchBot(start, 1, seed)))),
		);
		expect(moves.size).toBeGreaterThan(1);
	});

	it('does not depend on the step size', () => {
		const whole = inSlices(matchBot(parseFen(MIDDLE_GAME), 5, 9), Number.POSITIVE_INFINITY);
		for (const slice of [1, 37, 500])
			expect(inSlices(matchBot(parseFen(MIDDLE_GAME), 5, 9), slice)).toBe(whole);
	});

	// The board passes each game its own seed; the bot must play it, or every game at a level replays the same moves.
	it('is what the board gets for a full game, with the seed the board passes', () => {
		const position = parseFen(MIDDLE_GAME);
		for (const seed of [3, 4]) {
			const board = createBot(matchLevel(1), position, ['h2e2'], { seed });
			expect(moveKey(runToEnd(board))).toBe(moveKey(runToEnd(matchBot(position, 1, seed))));
		}
	});
});
