import { describe, expect, it } from 'vitest';
import { CURRICULUM, type Goal, type Level, learnLevelOf } from '../../src/game/config/index.ts';
import { fitsRow, rowProblems } from './row-checks.ts';

const MATE_ONE = learnLevelOf('mate.one');
const MATE_ONE_FAMILIAR = CURRICULUM.find((r) => r.role === 'familiar' && r.rules[0] === 'mate.one')
	?.id as number;
const CHECK_GIVE = learnLevelOf('check.give');

const puzzle = (id: number, type: 'mate' | 'check', fen: string, solution: string[]): Level => {
	const minMoves = Math.ceil(solution.length / 2);
	const goal: Goal = { type };
	return { id, kind: 'puzzle', fen, goal, moveLimit: minMoves, minMoves, bot: 'line', solution };
};

const unshown = (level: Level): boolean =>
	[...rowProblems(level)].some((p) => p.startsWith('the position does not show'));

describe('the first mates need no General on an open file (review S1)', () => {
	it('passes a mate in 1 whose Chariot covers the only escape', () => {
		const level = puzzle(MATE_ONE, 'mate', '1R7/9/4bk3/9/2b6/9/8p/9/9/3K5 w - - 0 1', ['b9f9']);
		expect(fitsRow(level)).toBe(true);
	});

	it('refuses a mate in 1 whose escape only the red General covers', () => {
		// The black General on d8 could step to e8 but for the red General on the open e-file.
		const level = puzzle(MATE_ONE, 'mate', '5a3/3k5/9/2R6/9/9/9/n3K4/9/9 w - - 0 1', ['c6d6']);
		expect(unshown(level)).toBe(true);
	});

	it('passes a check, then a mate, with every escape under a red piece', () => {
		const fen = '3k5/4a1N2/9/4R4/6b2/9/9/4K4/6r2/9 w - - 0 1';
		const level = puzzle(MATE_ONE_FAMILIAR, 'mate', fen, ['e6d6', 'e8d7', 'd6d7']);
		expect(fitsRow(level)).toBe(true);
	});

	it('refuses a mate in 2 whose check is answered as the red General allows', () => {
		// After e8c7 the black General may not step to e9 only because of the open e-file; the mate itself needs no General.
		const fen = '3k1a3/4N4/5a3/1R7/6b2/1r7/9/9/4K4/9 w - - 0 1';
		const level = puzzle(MATE_ONE_FAMILIAR, 'mate', fen, ['e8c7', 'd9d8', 'b6d6']);
		expect(unshown(level)).toBe(true);
	});

	it('refuses a mate in 2 that opens with a quiet move', () => {
		const fen = '1R7/9/4bk3/9/2b6/9/8p/9/9/3K5 w - - 0 1';
		const level = puzzle(MATE_ONE_FAMILIAR, 'mate', fen, ['d0d1', 'i3i2', 'b9f9']);
		expect(unshown(level)).toBe(true);
	});
});

describe('the first check comes from afar', () => {
	it('passes a Chariot check down a long file', () => {
		const fen = '9/4k4/1n7/6p2/2b6/9/9/3K5/1R7/5A3 w - - 0 1';
		expect(fitsRow(puzzle(CHECK_GIVE, 'check', fen, ['b1e1']))).toBe(true);
	});

	it('refuses a Chariot check from the point beside the General', () => {
		const fen = '9/4k4/1R7/6p2/2b6/9/9/3K5/9/5A3 w - - 0 1';
		expect(unshown(puzzle(CHECK_GIVE, 'check', fen, ['b7e7']))).toBe(true);
	});
});
