import { describe, expect, it } from 'vitest';
import { type Level, levelById, PLAYOUT_FROM, type Strength } from '../../config';
import {
	applyMove,
	legalMoves,
	type Move,
	moveKey,
	outcome,
	type Position,
	parseFen,
	START_FEN,
} from '../xiangqi';
import { evaluateEndgame, evaluateFullGame } from './eval';
import { MIDDLE_GAME } from './fixtures';
import { createBot, endgameBot, runToEnd, STRENGTHS } from './index';

const finish = (pos: Position, strength: Strength, seed: number) => {
	const run = endgameBot(pos, strength, seed);
	return { move: runToEnd(run), nodes: run.nodes };
};

const mateInOne = (pos: Position): boolean =>
	legalMoves(pos).some((m) => outcome(applyMove(pos, m).position) === 'checkmate');

/** Black to move; 13 of its 14 moves let the red Cannon or Chariot mate at once. */
const ONE_SAFE_MOVE = '3k2C2/9/9/1P2R4/9/9/1c7/4K4/4A4/3A5 b - - 0 1';
const seeds = Array.from({ length: 10 }, (_, i) => i + 1);

// The five levels must play differently, or the level on the goal card means nothing.
describe('endgame bot strengths', () => {
	it('walks into mate at Strength 1, which sees no reply, and never from Strength 3 up', () => {
		const pos = parseFen(ONE_SAFE_MOVE);
		const walksIn = (s: Strength) =>
			seeds.filter((seed) => mateInOne(applyMove(pos, finish(pos, s, seed).move).position)).length;
		const weakest = walksIn(1);
		expect(weakest).toBeGreaterThan(seeds.length / 2);
		expect(walksIn(2)).toBeLessThan(weakest);
		for (const s of [3, 4, 5] as const) expect(walksIn(s), `strength ${s}`).toBe(0);
	}, 20_000);

	// Phones run the bot a few nodes per frame, so its cost is its node budget; 5 spends a boss's.
	it('spends more nodes the stronger it is, and never past its budget on a wide board', () => {
		const pos = parseFen(MIDDLE_GAME);
		const budgets = ([1, 2, 3, 4, 5] as const).map((s) => STRENGTHS[s].budget);
		expect(budgets).toEqual([...budgets].sort((a, b) => a - b));
		expect(STRENGTHS[5].budget).toBe(6_000);
		for (const s of [1, 2, 3, 4, 5] as const)
			for (const seed of [1, 2, 3])
				expect(finish(pos, s, seed).nodes).toBeLessThanOrEqual(STRENGTHS[s].budget);
	});
});

// The generator proves each start with one play-out; the bot must play it the same whatever id serves the start.
describe('endgame seeds', () => {
	it('plays the same reply whatever level id serves the start', () => {
		const level = levelById(PLAYOUT_FROM) as Level;
		const start = parseFen(level.fen);
		const red = legalMoves(start)[0] as Move;
		const pos = applyMove(start, red).position;
		const reply = (id: number) =>
			runToEnd(createBot({ ...level, id }, pos, [moveKey(red)], { seed: id + 1 }));
		expect(reply(182)).toEqual(reply(level.id));
		expect(reply(902)).toEqual(reply(level.id));
	});
});

// With material alone a winning side has no plan against a lone General and shuffles its pieces.
describe('evaluateEndgame', () => {
	it('scores a black General with less room and red attackers closer as better for red', () => {
		const boxed = parseFen('4k4/9/9/3R5/9/9/9/9/9/4K4 w - - 0 1');
		const loose = parseFen('4k4/9/9/9/9/9/9/9/3R5/4K4 w - - 0 1');
		expect(evaluateEndgame(boxed)).toBeGreaterThan(evaluateEndgame(loose));
	});
});

// A full game's Hint: no room on a full board, where a walled-in General is safe; the endgame's full room once the
// Chariots, Horses and Cannons are gone, where room is the mating plan.
describe('evaluateFullGame', () => {
	it('counts no room at the start, part of it with a Chariot each, and the full room in a bare endgame', () => {
		const start = parseFen(START_FEN);
		expect(evaluateFullGame(start)).toBe(evaluateEndgame(start, 0));
		const bare = parseFen('3k5/3a5/9/9/9/9/9/9/4P4/4K4 w - - 0 1');
		expect(evaluateFullGame(bare)).toBe(evaluateEndgame(bare));
		expect(evaluateEndgame(bare)).not.toBe(evaluateEndgame(bare, 0));
		const rooks = parseFen('r2k5/3a5/9/9/9/9/9/9/4P4/R3K4 w - - 0 1');
		const [none, full] = [evaluateEndgame(rooks, 0), evaluateEndgame(rooks)];
		expect(evaluateFullGame(rooks)).toBeGreaterThan(Math.min(none, full));
		expect(evaluateFullGame(rooks)).toBeLessThan(Math.max(none, full));
	});
});
