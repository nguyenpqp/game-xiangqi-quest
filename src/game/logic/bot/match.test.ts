import { describe, expect, it, vi } from 'vitest';
import { type Level, matchOf, RUNGS, type Rung, TOP_RUNG } from '../../config';
import {
	allowedMoves,
	applyMove,
	legalMoves,
	type Move,
	moveKey,
	type Position,
	parseFen,
	parseMoveKey,
	type Seen,
	START_FEN,
	seenAfter,
	seenAt,
} from '../xiangqi';
import { MIDDLE_GAME } from './fixtures';
import { type BotRun, createBot, matchBot, RUNG_LIMITS, runToEnd } from './index';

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
	it.each(RUNGS)('at rung %i gives a legal move on the full board', (d) => {
		const start = parseFen(START_FEN);
		const black = applyMove(start, legalMoves(start)[0] as Move).position;
		const move = runToEnd(matchBot(black, d, 1));
		expect(legalMoves(black).map(moveKey)).toContain(moveKey(move));
	});

	// A phone spends at most this many nodes on a move; a bigger budget would freeze the board for seconds.
	it.each(RUNGS)('at rung %i never creates more positions than its budget', (d) => {
		created.count = 0;
		runToEnd(matchBot(parseFen(MIDDLE_GAME), d, 2));
		expect(created.count).toBeLessThanOrEqual(RUNG_LIMITS[d].budget);
		expect(RUNG_LIMITS[d].budget).toBeLessThanOrEqual(CEILING);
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
			const board = createBot(matchOf(0, { rung: 4 }), position, ['h2e2'], { seed });
			expect(moveKey(runToEnd(board))).toBe(moveKey(runToEnd(matchBot(position, 4, seed))));
		}
	});
});

/** The top rung's first move from the start position, with red (`w`) or black (`b`) to move. */
const opening = (turn: 'w' | 'b', seed: number): string =>
	moveKey(runToEnd(matchBot(parseFen(START_FEN.replace(' w ', ` ${turn} `)), TOP_RUNG, seed)));

describe('the full-game bot looks past a capture to the reply', () => {
	it('at the top rung opens without giving a Cannon for a Horse, as red and as black', () => {
		for (const seed of [1, 2, 3]) {
			expect(['h2h9', 'b2b9']).not.toContain(opening('w', seed));
			expect(['h7h0', 'b7b0']).not.toContain(opening('b', seed));
		}
	});
});

/** A full game at the bot's rung `d` from `fen` after `line`: the board, the moves and the trail the round keeps. */
interface Game {
	readonly level: Level;
	readonly position: Position;
	readonly history: readonly string[];
	readonly trail: readonly Seen[];
}

function game(d: Rung, fen: string, line: readonly string[]): Game {
	let position = parseFen(fen);
	const trail = [seenAt(position)];
	for (const key of line) {
		trail.push(seenAfter(position, parseMoveKey(key)));
		position = applyMove(position, parseMoveKey(key)).position;
	}
	return { level: { ...matchOf(0, { rung: d }), fen }, position, history: line, trail };
}

const SEEDS = Array.from({ length: 20 }, (_, seed) => seed);

/** The board's bot for the side to move in `g`, with the seed and the trail the board passes. */
const botMove = (g: Game, seed: number): string =>
	moveKey(runToEnd(createBot(g.level, g.position, g.history, { seed, trail: g.trail })));

/**
 * Black's Chariot checks from a1 and a0 while the red General steps between e0 and e1. Red mates with i7-i9 once
 * the checks stop, so the third same check is the move every search wants.
 */
const PERPETUAL = '5k3/7R1/8R/9/6P2/8P/p8/9/r4N3/4K4 b';
const CHECKS = ['a1a0', 'e0e1', 'a0a1', 'e1e0'];

describe('the full-game bot under the repeat rules', () => {
	// A bot that broke the rule would win a lost game by checking forever, the one thing the player may not do.
	it.each(RUNGS)(
		'at rung %i never plays a banned check, its random move included',
		(d) => {
			const state = game(d, PERPETUAL, [...CHECKS, ...CHECKS]);
			expect(moveKey(runToEnd(matchBot(state.position, TOP_RUNG, 0)))).toBe('a1a0');
			const allowed = allowedMoves(state.trail, state.position).map(moveKey);
			expect(allowed).not.toContain('a1a0');
			for (const seed of SEEDS) expect(allowed).toContain(botMove(state, seed));
		},
		20_000,
	);

	// Generals alone, even material: a bot not behind plays on rather than shuffle into a draw, unless it must.
	it('keeps off a drawing third occurrence while it has another move', () => {
		const shuffle = ['f9f8', 'd0d1', 'f8f9', 'd1d0'];
		const free = game(1, '5k3/9/9/9/9/9/9/9/9/3K5 b', [...shuffle, ...shuffle]);
		const unruled = RUNGS.flatMap((d) =>
			SEEDS.map((seed) => moveKey(runToEnd(matchBot(free.position, d, seed)))),
		);
		expect(unruled).toContain('f9f8');
		for (const d of RUNGS)
			for (const seed of SEEDS)
				expect(botMove({ ...free, level: matchOf(0, { rung: d }) }, seed)).toBe('f9e9');

		const boxed = ['f9f8', 'e0e1', 'f8f9', 'e1e0'];
		const only = game(1, '5k3/9/9/9/9/9/9/9/9/4K4 b', [...boxed, ...boxed]);
		expect(botMove(only, 0)).toBe('f9f8');
	});
});

/** Black's Chariot follows a loose red Horse between c2 and a3; its next a9c9 is the third same chase. */
const CHASE = '1r1k5/9/9/9/9/9/9/2N6/9/4K4 b';
const CHASES = ['c9a9', 'a3c2', 'a9c9', 'c2a3'];

// The bot plays under the rules it holds the player to: it never chases one piece a third time.
it('never plays a banned chase at any rung, its random move included', () => {
	const state = game(1, CHASE, ['b9c9', 'c2a3', ...CHASES, ...CHASES.slice(0, 2)]);
	const allowed = allowedMoves(state.trail, state.position).map(moveKey);
	expect(allowed).not.toContain('a9c9');
	const unruled = RUNGS.flatMap((d) =>
		SEEDS.map((seed) => moveKey(runToEnd(matchBot(state.position, d, seed)))),
	);
	expect(unruled).toContain('a9c9');
	for (const d of RUNGS)
		for (const seed of SEEDS)
			expect(allowed).toContain(botMove({ ...state, level: matchOf(0, { rung: d }) }, seed));
}, 60_000);
