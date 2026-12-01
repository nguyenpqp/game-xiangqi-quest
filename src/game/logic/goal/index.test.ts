import { describe, expect, it } from 'vitest';
import { applyMove, type Move, type Position, parseFen, parseMoveKey } from '../xiangqi';
import { type Capture, goalMet } from './index';

const sq = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;

/** Plays ICCS moves from a FEN and returns what a round would hand to goalMet. */
function play(fen: string, keys: string[]) {
	let position: Position = parseFen(fen);
	let lastMove: Move | null = null;
	const captures: Capture[] = [];
	for (const key of keys) {
		const move = parseMoveKey(key);
		const result = applyMove(position, move);
		if (result.captured) captures.push({ piece: result.captured, square: move.to });
		position = result.position;
		lastMove = move;
	}
	return { position, lastMove, captures };
}

describe('goalMet', () => {
	const hunt = '3k5/9/9/9/9/9/9/2n6/9/R3K4 w - - 0 1';
	const capture = { type: 'capture', square: sq('c2') } as const;

	it('capture: met when red takes the piece on the marked square', () => {
		const r = play(hunt, ['a0a2', 'd9d8', 'a2c2']);
		expect(goalMet(capture, r.position, r.lastMove, r.captures)).toBe(true);
	});

	it('capture: not met when the target left and red stepped onto the empty square', () => {
		const r = play(hunt, ['a0a1', 'c2b4', 'a1a2', 'd9d8', 'a2c2']);
		expect(goalMet(capture, r.position, r.lastMove, r.captures)).toBe(false);
	});

	it('capture: not met when red captured elsewhere, then moved quietly onto the square', () => {
		const r = play('3k5/9/9/9/9/9/9/9/p8/R3K4 w - - 0 1', ['a0a1', 'd9d8', 'a1a2', 'd8d9', 'a2c2']);
		expect(r.captures).toHaveLength(1);
		expect(goalMet(capture, r.position, r.lastMove, r.captures)).toBe(false);
	});

	it('capture: not met when black recaptures on the marked square', () => {
		const r = play(hunt, ['a0a1', 'c2b4', 'a1a2', 'd9d8', 'a2c2', 'b4c2']);
		expect(r.captures).toEqual([{ piece: { side: 'red', kind: 'chariot' }, square: sq('c2') }]);
		expect(goalMet(capture, r.position, r.lastMove, r.captures)).toBe(false);
	});

	it('reach: met when a red move ends on the marked square', () => {
		const reach = { type: 'reach', square: sq('a5') } as const;
		const before = play(hunt, []);
		expect(goalMet(reach, before.position, before.lastMove, before.captures)).toBe(false);
		const r = play(hunt, ['a0a5']);
		expect(goalMet(reach, r.position, r.lastMove, r.captures)).toBe(true);
	});

	it('check: met when the black general is in check', () => {
		const quiet = play(hunt, ['a0a1']);
		expect(goalMet({ type: 'check' }, quiet.position, quiet.lastMove, quiet.captures)).toBe(false);
		const r = play(hunt, ['a0a9']);
		expect(goalMet({ type: 'check' }, r.position, r.lastMove, r.captures)).toBe(true);
	});

	it('mate: met when black has no legal move after red moved, in check or not', () => {
		const mate = play('3k5/R8/9/9/9/9/9/9/9/1R3K3 w - - 0 1', ['b0b9']);
		expect(goalMet({ type: 'mate' }, mate.position, mate.lastMove, mate.captures)).toBe(true);
		const stale = play('3k5/R8/9/9/9/9/9/9/9/4RK3 w - - 0 1', ['e0e5']);
		expect(goalMet({ type: 'mate' }, stale.position, stale.lastMove, stale.captures)).toBe(true);
		const check = play(hunt, ['a0a9']);
		expect(goalMet({ type: 'mate' }, check.position, check.lastMove, check.captures)).toBe(false);
	});

	it('captureAll: met when black has only its general left', () => {
		const one = play(hunt, ['a0a2']);
		expect(goalMet({ type: 'captureAll' }, one.position, one.lastMove, one.captures)).toBe(false);
		const r = play(hunt, ['a0a2', 'd9d8', 'a2c2']);
		expect(goalMet({ type: 'captureAll' }, r.position, r.lastMove, r.captures)).toBe(true);
	});
});
