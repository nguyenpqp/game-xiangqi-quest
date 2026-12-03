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
