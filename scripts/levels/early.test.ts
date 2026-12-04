import { describe, expect, it } from 'vitest';
import {
	blackMovesAt,
	CURRICULUM,
	type Level,
	learnLevelOf,
	levelById,
} from '../../src/game/config/index.ts';
import { repliesAt } from '../../src/game/logic/bot/index.ts';
import { parseFen, square } from '../../src/game/logic/xiangqi/index.ts';
import {
	botChecksAfterFirstMove,
	checkFree,
	keyMoves,
	solutionChecks,
	TAUGHT_AT,
} from './early.ts';
import { sagaRecipe } from './plan.ts';
import { quietMiddle } from './row-checks.ts';
import { Solver } from './solver.ts';
import { problemsOf } from './verify.ts';

/** A Chariot level before this rule: its only fast win checks, and its Chariot, once it may move, checks. */
const OLD_CHECKING_LEVEL: Level = {
	id: learnLevelOf('chariot.move') + 1,
	kind: 'puzzle',
	fen: '9/4a4/3k5/9/9/5r3/2R6/9/4K4/6B2 w - - 0 1',
	goal: { type: 'reach', square: 23 },
	moveLimit: 4,
	minMoves: 2,
	bot: 'line',
	solution: ['c3c7', 'd7d8', 'c7f7'],
};

const fewestMoves = (level: Level, filter?: typeof checkFree): number | null =>
	new Solver(level.goal, repliesAt(level.id), Number.POSITIVE_INFINITY, filter).distance(
		parseFen(level.fen),
		level.minMoves + 2,
	);

describe('levels before check is taught', () => {
	it('rejects a level whose fastest win or bot reply needs a check', () => {
		expect(solutionChecks(OLD_CHECKING_LEVEL)).toBe(true);
		expect(fewestMoves(OLD_CHECKING_LEVEL, checkFree)).not.toBe(fewestMoves(OLD_CHECKING_LEVEL));
		const moves = CURRICULUM.find((r) => blackMovesAt(r.id).has('chariot'))?.id as number;
		expect(botChecksAfterFirstMove({ ...OLD_CHECKING_LEVEL, id: moves })).toBe(true);
	});

	// Combine and review levels have the longest lines and the most bot replies before check is taught.
	it('makes each combine and review level before check is taught win fastest with no check and meet no bot check', () => {
		const rows = CURRICULUM.filter(
			(r) => r.id < TAUGHT_AT && (r.role === 'combine' || r.role === 'review'),
		);
		for (const { id } of rows) {
			const level = levelById(id) as Level;
			expect(solutionChecks(level), `level ${id}`).toBe(false);
			expect(fewestMoves(level, checkFree), `level ${id}`).toBe(level.minMoves);
			expect(fewestMoves(level), `level ${id}`).toBe(level.minMoves);
			expect(botChecksAfterFirstMove(level), `level ${id}`).toBe(false);
		}
		// About 4 s on one core: past vitest's 5 s default when other test files share the machine.
	}, 20_000);

	it('makes verify reject the old level whose only fast win checks', () => {
		expect(problemsOf(OLD_CHECKING_LEVEL)).toContain(
			`level ${OLD_CHECKING_LEVEL.id}: the solution gives check before check is taught`,
		);
	});

	// The Middle game's rows before its check that takes also win quietly, so no line shows that idea early.
	it('applies to every saga slot before check is taught, and before mid.checkTake, so a full rerun keeps it', () => {
		const planned = CURRICULUM.filter((r) => sagaRecipe(r.id)).map((r) => r.id);
		const ruled = planned.filter((id) => sagaRecipe(id)?.checkFree);
		expect(ruled).toEqual(planned.filter((id) => id < TAUGHT_AT || quietMiddle(id)));
		expect(planned.filter(quietMiddle)).toEqual([123, 124, 125, 126]);
	});
});

const keysOf = (id: number, fen: string, target: number) => {
	const solver = new Solver({ type: 'capture', square: target }, repliesAt(id));
	const start = parseFen(fen);
	const limits = { minMoves: 2, moveLimit: 3 };
	return { all: solver.winningMoves(start, 3), keys: keyMoves(solver, start, limits, true) };
};

describe('key moves before check is taught', () => {
	// The player who has not met check finds the quiet key; a check that needs the spare move is no second answer.
	it('counts a check only when it wins in the fewest moves', () => {
		const { all, keys } = keysOf(22, '3k5/5R3/9/9/9/9/9/7p1/7p1/4K4 w - - 0 1', square(7, 7));
		expect(all).toContain('f8f9');
		expect(keys).toEqual(['f8f2']);
	});

	// The check-free solver finds only d6e6 here: d6d5 wins in 2 too, so the level has two answers.
	it('counts every quiet first move that wins, even one whose line needs a check', () => {
		const { keys } = keysOf(7, '9/5kr2/9/3R2p2/4p4/9/9/9/9/4K4 w - - 0 1', square(4, 4));
		expect(keys).toEqual(['d6d5', 'd6e6']);
	});
});
