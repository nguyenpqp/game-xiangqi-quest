import { describe, expect, it } from 'vitest';
import { type Level, type LevelRow, rowOf, sagaLevels } from '../../src/game/config/index.ts';
import { PROOFS, proofOf } from './proofs.ts';

describe('theme proofs', () => {
	it('holds on each stored level of its theme', () => {
		const proved = sagaLevels.filter((l) => proofOf(rowOf(l.id) as LevelRow));
		expect(proved.length).toBeGreaterThan(0);
		for (const level of proved)
			expect(proofOf(rowOf(level.id) as LevelRow)?.(level), `level ${level.id}`).toBe(true);
	});
});

/** A capture puzzle at `id` from a FEN and a line. */
const capture = (id: number, fen: string, square: number, solution: string[]): Level => ({
	id,
	kind: 'puzzle',
	fen: `${fen} w - - 0 1`,
	goal: { type: 'capture', square },
	minMoves: (solution.length + 1) / 2,
	moveLimit: (solution.length + 3) / 2,
	bot: 'line',
	solution,
});

// L58 teaches only that the Elephant cannot cross: a black capture on the way would teach something else.
describe('the river row after the learn row', () => {
	const river = PROOFS['familiar:elephant.river'];
	const TARGET = 27;

	it('passes a level where black can take nothing', () => {
		const level = capture(58, '4k4/9/9/p8/c8/2B5R/9/9/5K3/9', TARGET, ['i4i6', 'e9d9', 'i6a6']);
		expect(river?.(level)).toBe(true);
	});

	it('refuses a black Horse in front that takes the Elephant at the start', () => {
		const level = capture(58, '3k5/2R6/9/p8/n8/2B6/9/4K4/9/9', TARGET, ['c8a8']);
		expect(river?.(level)).toBe(false);
	});

	it('refuses a black Chariot that can take the red Chariot at the start, even once it steps away', () => {
		const level = capture(58, '4k4/9/9/p8/r7R/2B6/9/9/5K3/9', TARGET, ['i5i4']);
		expect(river?.(level)).toBe(false);
	});

	it('refuses a first move that puts the Chariot where a black Cannon takes it', () => {
		const level = capture(58, '4k4/9/9/p8/c3p4/2B5R/9/9/5K3/9', TARGET, ['i4i5']);
		expect(river?.(level)).toBe(false);
	});
});

// L46 teaches clearing the leg: the Horse's jump crosses the point a red Chariot stood on.
describe('the Horse row where a Chariot clears the leg', () => {
	const unblock = PROOFS['horse.unblock'];
	const A0 = 81;
	const line = ['b3c1', 'd9d8', 'b1b2', 'd8d7', 'c1a0'];

	it('passes the Chariot stepping off the leg of the Horse capture', () => {
		const level = capture(46, '3k5/9/9/9/9/9/1N7/9/1R3K3/p1p6', A0, line);
		expect(unblock?.(level)).toBe(true);
	});

	it('refuses a leg that a Cannon left', () => {
		const level = capture(46, '3k5/9/9/9/9/9/1N7/9/1C3K3/p1p6', A0, line);
		expect(unblock?.(level)).toBe(false);
	});

	it('refuses a Chariot move off another point', () => {
		const level = capture(46, '3k5/9/9/9/7R1/9/1N7/9/5K3/p1p6', A0, [
			'b3c1',
			'd9d8',
			'h5h6',
			'd8d7',
			'c1a0',
		]);
		expect(unblock?.(level)).toBe(false);
	});
});

/** A captureAll puzzle at `id` from a FEN and a line. */
const captureAll = (id: number, fen: string, solution: string[]): Level => ({
	...capture(id, fen, 0, solution),
	goal: { type: 'captureAll' },
});

// L34 teaches the Cannon's fork: a first move that wins as fast without it skips the lesson.
describe('the Cannon fork row', () => {
	const fork = PROOFS['cannon.fork'];

	it('passes a level whose one fastest first move is the fork', () => {
		const level = captureAll(34, '3k5/4P4/9/2p1P1P1p/9/5C2R/9/5K3/9/9', [
			'f4f6',
			'c6c5',
			'f6i6',
			'c5c4',
			'i4c4',
		]);
		expect(fork?.(level)).toBe(true);
	});

	it('refuses a fork when the Chariot alone also wins in 3, by c4c5', () => {
		const level = captureAll(34, '5k3/3CP4/9/p1P2P2p/9/2R6/9/9/3K5/9', [
			'd8d6',
			'a6a5',
			'd6i6',
			'a5a4',
			'c4a4',
		]);
		expect(fork?.(level)).toBe(false);
	});
});
