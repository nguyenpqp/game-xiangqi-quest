import { describe, expect, it } from 'vitest';
import { parseFen } from '../../logic/xiangqi';
import { SAGA_SIZE } from '../chapters';
import { endgameLevels, endlessLevels, sagaLevels } from './index';

describe('endgame bank', () => {
	// A multiple of 5 keeps each start at the one Strength its play-outs were proven against, on every walk.
	it('rotates Strength 1 to 5 over a bank whose size is a multiple of 5', () => {
		expect(endgameLevels.length % 5).toBe(0);
		expect(endgameLevels.map((l) => l.bot)).toEqual(endgameLevels.map((_, k) => (k % 5) + 1));
	});

	// The first walk serves endgame k at the saga's end + 2 + 2k.
	it('numbers each start with the level its first walk serves it at', () => {
		expect(endgameLevels.map((l) => l.id)).toEqual(
			endgameLevels.map((_, k) => SAGA_SIZE + 2 + 2 * k),
		);
	});

	// No stored line: the bot plays from the first move, and the hint searches instead of replaying.
	it('asks for mate, red to move, with no solution, and allows half again the moves the hint needed', () => {
		for (const level of endgameLevels) {
			expect(level.kind).toBe('endgame');
			expect(level.goal).toEqual({ type: 'mate' });
			expect(level.solution).toEqual([]);
			expect(parseFen(level.fen).turn).toBe('red');
			expect(level.moveLimit, `level ${level.id}`).toBe(
				level.minMoves + Math.ceil(level.minMoves / 2),
			);
		}
	});

	// Short enough for the 3-5 minute round, long enough not to be a puzzle in disguise.
	it('needs 5 to 14 red moves when every hint is followed', () => {
		for (const level of endgameLevels) {
			expect(level.minMoves).toBeGreaterThanOrEqual(5);
			expect(level.minMoves).toBeLessThanOrEqual(14);
		}
	});

	// The game asks `endgameStrength`, which needs both: a level with one and not the other plays as a puzzle.
	it('marks a level as an endgame exactly when its bot has a Strength, in every bank', () => {
		for (const level of [...sagaLevels, ...endlessLevels, ...endgameLevels])
			expect(level.kind === 'endgame', `level ${level.id}`).toBe(typeof level.bot === 'number');
	});

	it('repeats no start, and shares none with the puzzles', () => {
		const puzzles = new Set([...sagaLevels, ...endlessLevels].map((l) => l.fen));
		const fens = endgameLevels.map((l) => l.fen);
		expect(new Set(fens).size).toBe(fens.length);
		expect(fens.filter((f) => puzzles.has(f))).toEqual([]);
	});
});
