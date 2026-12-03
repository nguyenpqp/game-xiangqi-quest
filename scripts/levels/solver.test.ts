import { describe, expect, it } from 'vitest';
import type { Goal } from '../../src/game/config/index.ts';
import { STILL_SOLDIER_LEVEL, STILL_SOLDIERS } from '../../src/game/logic/bot/fixtures.ts';
import { repliesAt } from '../../src/game/logic/bot/index.ts';
import { goalMet } from '../../src/game/logic/goal/index.ts';
import { followTarget } from '../../src/game/logic/round-state/index.ts';
import {
	applyMove,
	type Kind,
	legalMoves,
	type Position,
	parseFen,
	parseMoveKey,
} from '../../src/game/logic/xiangqi/index.ts';
import { isFairStart, place } from './board.ts';
import { piece } from './recipe.ts';
import { rngOf } from './rng.ts';
import { BudgetExceeded, Solver } from './solver.ts';

const sq = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;

/** The rule the solver must match, searched with no memo and no move order; the goal follows the marked piece. */
function bruteWins(goal: Goal, pos: Position, n: number): boolean {
	if (n <= 0) return false;
	return legalMoves(pos).some((m) => {
		const { position, captured } = applyMove(pos, m);
		if (goalMet(goal, position, m, captured ? [{ piece: captured, square: m.to }] : []))
			return true;
		const replies = legalMoves(position);
		return (
			n > 1 &&
			replies.length > 0 &&
			replies.every((r) => bruteWins(followTarget(goal, r), applyMove(position, r).position, n - 1))
		);
	});
}

describe('Solver', () => {
	it('finds no forced capture when the marked piece can step off its square', () => {
		const hunt = parseFen('3k5/9/9/9/9/9/9/2n6/9/R3K4 w - - 0 1');
		expect(
			new Solver({ type: 'capture', square: sq('c2') }, legalMoves).distance(hunt, 3),
		).toBeNull();
	});

	// The round moves a capture goal with the marked piece, so a fleeing piece is still the target.
	it('wins when the marked piece flees onto a square red attacks', () => {
		// Black's general is boxed in, so the horse on a9 must step to b7 or c8, both attacked.
		const fled = parseFen('n1R6/5k3/7R1/9/9/9/9/9/9/4K4 b - - 0 1');
		expect(legalMoves(fled).every((m) => m.from === sq('a9'))).toBe(true);
		expect(new Solver({ type: 'capture', square: sq('a9') }, legalMoves).holds(fled, 1)).toBe(true);
	});

	it('proves a two-move capture of a boxed piece, lists every key and plays the main line', () => {
		const boxed = parseFen('3a5/4k4/9/9/9/9/9/9/9/R4K3 w - - 0 1');
		const solver = new Solver({ type: 'capture', square: sq('d9') }, legalMoves);
		expect(solver.distance(boxed, 3)).toBe(2);
		expect(solver.winningMoves(boxed, 2)).toEqual(['a0a9', 'a0d0']);
		expect(solver.line(boxed, 2)).toEqual(['a0a9', 'e8d8', 'a9d9']);
	});

	it('counts a stalemate as a mate, since a side with no legal move loses', () => {
		const pos = parseFen('4k4/R8/9/9/9/8R/9/9/9/3K5 w - - 0 1');
		expect(new Solver({ type: 'mate' }, legalMoves).winningMoves(pos, 1)).toEqual([
			'a8f8',
			'i4f4',
			'i4i9',
		]);
	});

	it('gives red no win when black has no legal reply and the goal is unmet', () => {
		const stuck = applyMove(
			parseFen('4k4/R8/9/9/9/8R/9/9/9/3K5 w - - 0 1'),
			parseMoveKey('a8f8'),
		).position;
		expect(legalMoves(stuck)).toEqual([]);
		expect(new Solver({ type: 'capture', square: sq('a0') }, legalMoves).holds(stuck, 3)).toBe(
			false,
		);
	});

	// The bot keeps a Soldier still before its chapter: a proof against a Soldier step would drop a level red wins.
	it("wins against the level's replies where every legal reply would hold", () => {
		const soldiers = parseFen(STILL_SOLDIERS);
		const level = new Solver({ type: 'captureAll' }, repliesAt(STILL_SOLDIER_LEVEL));
		expect(level.distance(soldiers, 2)).toBe(2);
		expect(level.line(soldiers, 2)).toEqual(['i6e6', 'd9d8', 'e6a6']);
		expect(new Solver({ type: 'captureAll' }, legalMoves).wins(soldiers, 2)).toBe(false);
	});

	it('gives up past its node budget', () => {
		const boxed = parseFen('3a5/4k4/9/9/9/9/9/9/9/R4K3 w - - 0 1');
		const solver = new Solver({ type: 'capture', square: sq('d9') }, legalMoves, 1);
		expect(() => solver.distance(boxed, 3)).toThrow(BudgetExceeded);
	});

	it('agrees with a plain search on seeded random positions, for every goal', () => {
		const kinds: Kind[] = ['chariot', 'horse', 'cannon', 'soldier'];
		let compared = 0;
		for (let seed = 0; compared < 30; seed++) {
			const rng = rngOf(seed);
			const placed = place(rng, [
				piece('black', 'general'),
				piece('red', 'general'),
				piece('black', rng.pick(['advisor', 'elephant'])),
				piece('black', rng.pick(kinds)),
				piece('red', rng.pick(kinds)),
				piece('red', rng.pick(kinds)),
			]);
			if (!placed || !isFairStart(placed.position)) continue;
			const { position, at } = placed;
			const goals: Goal[] = [
				{ type: 'mate' },
				{ type: 'check' },
				{ type: 'captureAll' },
				{ type: 'capture', square: at[3] as number },
			];
			for (const goal of goals) {
				const solver = new Solver(goal, legalMoves);
				for (const n of [1, 2])
					expect(solver.wins(position, n), `${seed} ${goal.type} ${n}`).toBe(
						bruteWins(goal, position, n),
					);
			}
			compared++;
		}
	});
});
