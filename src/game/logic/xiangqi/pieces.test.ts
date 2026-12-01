import { describe, expect, it } from 'vitest';
import { legalMoves, moveKey, parseFen, parseMoveKey, START_FEN } from './index';

/** Legal moves as sorted ICCS keys; `from` is an ICCS square such as `"e4"`. */
function keys(fen: string, from?: string): string[] {
	const pos = parseFen(fen);
	const sq = from === undefined ? undefined : parseMoveKey(`${from}${from}`).from;
	return legalMoves(pos, sq).map(moveKey).sort();
}

describe('piece rules', () => {
	it('gives red 44 legal moves in the opening position', () => {
		expect(keys(START_FEN)).toHaveLength(44);
	});

	it('moves a horse one step straight then one diagonal, never over a piece on its leg', () => {
		const fen = '3k5/9/9/9/4P4/4N4/9/9/9/4K4 w - - 0 1';
		expect(keys(fen, 'e4')).toEqual(['e4c3', 'e4c5', 'e4d2', 'e4f2', 'e4g3', 'e4g5']);
	});

	it('moves an elephant two diagonal steps on its own half only', () => {
		const fen = '3k5/9/9/9/9/2B6/9/9/9/4K4 w - - 0 1';
		expect(keys(fen, 'c4')).toEqual(['c4a2', 'c4e2']);
	});

	it('does not let an elephant jump a piece on its eye', () => {
		const fen = '3k5/9/9/9/9/2B6/3P5/9/9/4K4 w - - 0 1';
		expect(keys(fen, 'c4')).toEqual(['c4a2']);
	});

	it('keeps an advisor on the palace diagonals', () => {
		const fen = '5k3/9/9/9/9/9/9/9/4A4/3K5 w - - 0 1';
		expect(keys(fen, 'e1')).toEqual(['e1d2', 'e1f0', 'e1f2']);
	});

	it('keeps the general inside the palace', () => {
		const fen = '5k3/9/9/9/9/9/9/9/9/3K5 w - - 0 1';
		expect(keys(fen, 'd0')).toEqual(['d0d1', 'd0e0']);
	});

	it('lets a cannon capture only over exactly one screen', () => {
		const fen = 'r2k5/9/n8/9/9/9/P8/9/9/C3K4 w - - 0 1';
		expect(keys(fen, 'a0')).toEqual(['a0a1', 'a0a2', 'a0a7', 'a0b0', 'a0c0', 'a0d0']);
	});

	it('slides a chariot until the first piece and captures an enemy there', () => {
		const fen = '3k5/9/9/9/9/9/9/9/p8/R3K4 w - - 0 1';
		expect(keys(fen, 'a0')).toEqual(['a0a1', 'a0b0', 'a0c0', 'a0d0']);
	});

	it('moves a red soldier forward only, and sideways once it crossed the river', () => {
		const fen = '2P2k3/9/9/2P6/9/9/2P6/9/9/4K4 w - - 0 1';
		expect(keys(fen, 'c3')).toEqual(['c3c4']);
		expect(keys(fen, 'c6')).toEqual(['c6b6', 'c6c7', 'c6d6']);
		expect(keys(fen, 'c9')).toEqual(['c9b9', 'c9d9']);
	});

	it('moves a black soldier toward red', () => {
		const fen = '3k5/9/9/2p6/9/9/2p6/9/9/4K4 b - - 0 1';
		expect(keys(fen, 'c6')).toEqual(['c6c5']);
		expect(keys(fen, 'c3')).toEqual(['c3b3', 'c3c2', 'c3d3']);
	});

	it('gives no moves for an empty square or a piece of the side not to move', () => {
		expect(keys(START_FEN, 'e5')).toEqual([]);
		expect(keys(START_FEN, 'e9')).toEqual([]);
	});
});
