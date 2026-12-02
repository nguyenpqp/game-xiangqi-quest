import { describe, expect, it } from 'vitest';
import { type Level, levelById } from '../../src/game/config/index.ts';
import { parseFen } from '../../src/game/logic/xiangqi/index.ts';
import { attempt } from './build.ts';
import { botChecksAfterFirstMove, checkFree, solutionChecks, TAUGHT_AT } from './early.ts';
import { jobs } from './plan.ts';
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
			expect(problemsOf(level)).toEqual([]);
		},
	);

	it('makes the generator drop old level 7 and pick the stored one', () => {
		const recipe = jobs().find((j) => j.name === 'saga-7')?.recipe;
		if (!recipe) throw new Error('no saga-7 job');
		const { checkFreeId: _, ...loose } = recipe;
		expect(attempt(loose, 'saga-7-3')?.level.fen).toBe(OLD_SEVEN.fen);
		expect(attempt(recipe, 'saga-7-3')).toBeNull();
		expect(attempt(recipe, 'saga-7-9')?.level.fen).toBe(levelById(7)?.fen);
	});

	it('applies to every saga slot before check is taught, so a full rerun keeps it', () => {
		const ruled = jobs()
			.filter((j) => j.recipe.checkFreeId !== undefined)
			.map((j) => j.name);
		expect(ruled).toEqual(Array.from({ length: TAUGHT_AT - 1 }, (_, i) => `saga-${i + 1}`));
	});
});
