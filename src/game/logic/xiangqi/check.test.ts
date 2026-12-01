import { describe, expect, it } from 'vitest';
import { attackedBy, inCheck, legalMoves, moveKey, outcome, parseFen, parseMoveKey } from './index';

const keys = (fen: string, from?: string): string[] =>
	legalMoves(parseFen(fen), from === undefined ? undefined : at(from))
		.map(moveKey)
		.sort();
const at = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;

describe('check and the flying general', () => {
	it('forbids a move that leaves the two generals facing on one file', () => {
		const fen = '4k4/9/9/9/9/9/9/9/4N4/4K4 w - - 0 1';
		expect(keys(fen, 'e1')).toEqual([]);
	});

	it('forbids the general to step onto an open file that faces the other general', () => {
		const fen = '4k4/9/9/9/9/9/9/9/9/3K5 w - - 0 1';
		expect(keys(fen)).toEqual(['d0d1']);
	});

	it('sees a horse check only when the square beside the horse is empty', () => {
		const open = parseFen('4k4/4a4/3N5/9/9/9/9/9/9/3K5 b - - 0 1');
		const blocked = parseFen('4k4/3a5/3N5/9/9/9/9/9/9/3K5 b - - 0 1');
		expect(inCheck(open, 'black')).toBe(true);
		expect(inCheck(blocked, 'black')).toBe(false);
	});

	it('answers a cannon check by a second screen or a general step; taking the screen is no answer', () => {
		const fen = '4k4/r4n3/9/4P4/9/4C4/9/9/9/3K5 b - - 0 1';
		expect(inCheck(parseFen(fen), 'black')).toBe(true);
		expect(keys(fen)).toEqual(['a8e8', 'e9f9']);
	});

	it('does not let the general capture a protected piece', () => {
		const fen = '3k5/9/9/9/9/9/3n5/9/4r4/4K4 w - - 0 1';
		expect(inCheck(parseFen(fen), 'red')).toBe(true);
		expect(keys(fen)).toEqual(['e0d0', 'e0f0']);
	});
});

const checks = (fen: string, side: 'red' | 'black') => inCheck(parseFen(fen), side);

describe('soldier checks', () => {
	it('checks the red general from in front or beside, never from behind', () => {
		expect(checks('3k5/9/9/9/9/9/9/9/4p4/4K4 w - - 0 1', 'red')).toBe(true);
		expect(checks('3k5/9/9/9/9/9/9/9/9/3pK4 w - - 0 1', 'red')).toBe(true);
		expect(checks('3k5/9/9/9/9/9/9/9/4K4/4p4 w - - 0 1', 'red')).toBe(false);
	});

	it('checks the black general from in front or beside, never from behind', () => {
		expect(checks('4k4/4P4/9/9/9/9/9/9/9/3K5 b - - 0 1', 'black')).toBe(true);
		expect(checks('4kP3/9/9/9/9/9/9/9/9/3K5 b - - 0 1', 'black')).toBe(true);
		expect(checks('4P4/4k4/9/9/9/9/9/9/9/3K5 b - - 0 1', 'black')).toBe(false);
	});
});

describe('attackedBy', () => {
	const pos = parseFen('r2k5/9/n8/9/9/9/P8/9/9/C3K4 w - - 0 1');
	const red = attackedBy(pos, 'red');

	it('gives the cannon the squares past its screen, not its quiet moves', () => {
		for (const sq of ['a4', 'a5', 'a6', 'a7', 'f0', 'i0']) expect(red.has(at(sq))).toBe(true);
		for (const sq of ['a1', 'a2', 'a8', 'a9']) expect(red.has(at(sq))).toBe(false);
	});

	it('includes squares that hold a piece of the attacking side', () => {
		const guarded = parseFen('3k5/9/9/9/9/9/3n5/9/4r4/4K4 w - - 0 1');
		expect(attackedBy(guarded, 'black').has(at('e1'))).toBe(true);
	});
});

describe('outcome', () => {
	it('is checkmate when the side to move is in check with no legal move', () => {
		expect(outcome(parseFen('R2k5/R8/9/9/9/9/9/9/9/5K3 b - - 0 1'))).toBe('checkmate');
	});

	it('is stalemate when the side to move has no legal move but is not in check', () => {
		const pos = parseFen('3k5/R8/9/9/4R4/9/9/9/9/5K3 b - - 0 1');
		expect(inCheck(pos, 'black')).toBe(false);
		expect(outcome(pos)).toBe('stalemate');
	});

	it('is null while the side to move has a legal move', () => {
		expect(outcome(parseFen('3k5/R8/9/9/9/9/9/9/9/5K3 b - - 0 1'))).toBeNull();
	});
});
