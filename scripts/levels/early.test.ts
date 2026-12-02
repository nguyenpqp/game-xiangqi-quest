import { describe, expect, it } from 'vitest';
import { CURRICULUM, type Level, levelById } from '../../src/game/config/index.ts';
import { parseFen } from '../../src/game/logic/xiangqi/index.ts';
import { botChecksAfterFirstMove, checkFree, solutionChecks, TAUGHT_AT } from './early.ts';
import { sagaRecipe } from './plan.ts';
import { Solver } from './solver.ts';
import { problemsOf } from './verify.ts';

/** Level 7 before this rule: its only fast win checks, and the bot checks after c3c9. */
const OLD_SEVEN: Level = {
	id: 7,
	kind: 'puzzle',
	fen: '9/4a4/3k5/9/9/5r3/2R6/9/4K4/6B2 w - - 0 1',
	goal: { type: 'reach', square: 23 },
	moveLimit: 4,
	minMoves: 2,
	bot: 'line',
	solution: ['c3c7', 'd7d8', 'c7f7'],
};

const fewestMoves = (level: Level, filter?: typeof checkFree): number | null =>
	new Solver(level.goal, Number.POSITIVE_INFINITY, filter).distance(
		parseFen(level.fen),
		level.minMoves + 2,
	);

describe('levels before check is taught', () => {
	it('rejects a level whose fastest win or bot reply needs a check', () => {
		expect(solutionChecks(OLD_SEVEN)).toBe(true);
		expect(fewestMoves(OLD_SEVEN, checkFree)).not.toBe(fewestMoves(OLD_SEVEN));
		expect(botChecksAfterFirstMove(OLD_SEVEN)).toBe(true);
	});

	it.each([7, 8, 21, 23, 28])(
		'level %i wins fastest with no check and meets no bot check',
		(id) => {
			const level = levelById(id) as Level;
			expect(solutionChecks(level)).toBe(false);
			expect(fewestMoves(level, checkFree)).toBe(level.minMoves);
			expect(fewestMoves(level)).toBe(level.minMoves);
			expect(botChecksAfterFirstMove(level)).toBe(false);
		},
	);

	it('makes verify reject old level 7, whose only fast win checks', () => {
		expect(problemsOf(OLD_SEVEN)).toContain(
			'level 7: the solution gives check before check is taught',
		);
	});

	it('applies to every saga slot before check is taught, so a full rerun keeps it', () => {
		const planned = CURRICULUM.filter((r) => sagaRecipe(r.id)).map((r) => r.id);
		const ruled = planned.filter((id) => sagaRecipe(id)?.checkFreeId !== undefined);
		expect(ruled).toEqual(planned.filter((id) => id < TAUGHT_AT));
	});
});
