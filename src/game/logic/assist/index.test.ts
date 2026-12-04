import { describe, expect, it } from 'vitest';
import {
	BOOSTER_ROW_FROM_LEVEL,
	CURRICULUM,
	type Level,
	learnLevelOf,
	levelById,
} from '../../config';
import { chooseMoveSync } from '../bot';
import { playMove, type RoundState, revive, startRound, verdict } from '../round-state';
import { legalMoves, type Move, moveKey, parseFen, parseMoveKey } from '../xiangqi';
import {
	dangerTargets,
	guidance,
	hasIdleHint,
	scan,
	showsBoosterRow,
	showsDanger,
	startHint,
	takeBack,
} from './index';

const level = (id: number): Level => levelById(id) as Level;
const THREAT = parseFen('3k5/9/9/9/1R5p1/9/9/9/1r7/R3K4 w - - 0 1');
const at = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;

function runHint(state: RoundState): { move: Move; maxStep: number } {
	const run = startHint(state);
	let maxStep = 0;
	for (;;) {
		const before = run.nodes;
		const move = run.step(30);
		maxStep = Math.max(maxStep, run.nodes - before);
		if (move) return { move, maxStep };
	}
}

describe('which levels get which free assist', () => {
	it('shows danger squares until Scan unlocks and the idle hint until the Elephant chapter', () => {
		const scanAt = CURRICULUM.find((r) => r.role === 'combine' && r.theme === 'horse.hidden')
			?.id as number;
		expect(showsDanger(level(scanAt - 1))).toBe(true);
		expect(showsDanger(level(scanAt))).toBe(false);
		expect(hasIdleHint(level(5))).toBe(true);
		expect(hasIdleHint(level(50))).toBe(true);
		expect(hasIdleHint(level(learnLevelOf('elephant.move')))).toBe(false);
	});

	it('shows the first move after 2 fails in a row and guides every move after 3', () => {
		expect([0, 1, 2, 3, 7].map((streak) => guidance(streak))).toEqual([
			'none',
			'none',
			'firstMove',
			'everyMove',
			'everyMove',
		]);
	});

	it('shows the first move on the retry of a round lost on moves, and never guides less', () => {
		expect(guidance(0, true)).toBe('firstMove');
		expect(guidance(3, true)).toBe('everyMove');
	});

	// The goal of a Show row accepts any red piece on its point; only the guide teaches which piece the idea moves.
	it('guides every move of a Show row from the first try', () => {
		expect(guidance(0, false, true)).toBe('everyMove');
	});
});

describe('what a beginner sees on the board', () => {
	it('marks the targets where the moved piece would stand attacked', () => {
		const moves = legalMoves(THREAT, at('a0'));
		expect(dangerTargets(THREAT, moves).sort()).toEqual([at('a1'), at('b0')].sort());
	});

	it('scans the black piece that attacks and the red piece it attacks', () => {
		expect(scan(THREAT)).toEqual({ attackers: [at('b1')], threatened: [at('b5')] });
	});
});

describe('the hint', () => {
	it('gives the next solution move while the player follows the solution', () => {
		expect(moveKey(runHint(startRound(level(5))).move)).toBe(level(5).solution[0]);
	});

	it('searches off the line, a bounded number of nodes per step, for a move that still wins', () => {
		for (const id of [1, 5]) {
			const offLine = startRound({ ...level(id), solution: [] });
			const { move, maxStep } = runHint(offLine);
			expect(maxStep).toBeLessThanOrEqual(30);
			let state = playMove(offLine, move);
			for (const key of level(id).solution.slice(1)) {
				state = playMove(state, parseMoveKey(key));
			}
			expect(verdict(state)).toBe('won');
		}
	});
	// A paid Hint must not end the round: a1a8 is the only safe capture, and it leaves black held.
	it('does not fall back on a move that leaves black only a held kind to move', () => {
		const state = startRound({
			...level(4),
			fen: '4ka3/p8/9/2p6/9/9/9/9/R8/3K5 w - - 0 1',
			goal: { type: 'reach', square: at('e9') },
			moveLimit: 5,
			solution: [],
		});
		expect(verdict(playMove(state, parseMoveKey('a1a8')))).toBe('held');
		const { move } = runHint(state);
		expect(verdict(playMove(state, move))).toBeNull();
	});
});

describe('undo', () => {
	it('restores the position and refunds the one move, a revive kept', () => {
		const start = startRound(level(5));
		const red = playMove(
			start,
			legalMoves(start.position).find((m) => moveKey(m) !== level(5).solution[0]) as Move,
		);
		const replied = playMove(
			red,
			chooseMoveSync(red.level, red.position, red.history, { seed: 1 }),
		);
		const back = takeBack(replied);
		expect(back.position).toEqual(start.position);
		expect(back.movesLeft).toBe(start.movesLeft);
		expect(takeBack(revive(replied)).movesLeft).toBe(start.movesLeft + 2);
		expect(takeBack(back)).toBe(back);
	});
});

// A new player watches only the board for the first three levels: the booster row would be noise they cannot use.
describe('the booster row', () => {
	it('stays away on levels 1 to 3 and shows from level 4', () => {
		expect(BOOSTER_ROW_FROM_LEVEL).toBe(4);
		expect([1, 2, 3, 4, 5, 10].map((id) => showsBoosterRow(level(id)))).toEqual([
			false,
			false,
			false,
			true,
			true,
			true,
		]);
	});
});

// The free danger marks hand over to the Scan booster: they stop on the level before Scan's lesson.
describe('danger marks end where Scan starts', () => {
	it('shows them on level 44 and not on 45, the Scan lesson', () => {
		expect(showsDanger(level(44))).toBe(true);
		expect(showsDanger(level(45))).toBe(false);
	});
});
