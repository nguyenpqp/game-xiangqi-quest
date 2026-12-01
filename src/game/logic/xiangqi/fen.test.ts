import { describe, expect, it } from 'vitest';
import { moveKey, parseFen, parseMoveKey, START_FEN, square, toFen } from './index';

describe('FEN', () => {
	it('reads the opening position with red to move', () => {
		const pos = parseFen(START_FEN);
		expect(pos.turn).toBe('red');
		expect(pos.board).toHaveLength(90);
		expect(pos.board[square(4, 9)]).toEqual({ side: 'red', kind: 'general' });
		expect(pos.board[square(1, 2)]).toEqual({ side: 'black', kind: 'cannon' });
		expect(pos.board[square(4, 4)]).toBeNull();
	});

	it('round-trips through toFen and parseFen', () => {
		for (const fen of [
			START_FEN,
			'4k4/r4n3/9/4P4/9/4C4/9/9/9/3K5 b - - 0 1',
			'2P2k3/9/9/2P6/9/9/2P6/9/9/4K4 w - - 0 1',
		]) {
			expect(toFen(parseFen(fen))).toBe(fen);
			const pos = parseFen(fen);
			expect(parseFen(toFen(pos))).toEqual(pos);
		}
	});

	it('reads the e and h letters as elephant and horse', () => {
		const pos = parseFen('3k5/9/9/9/9/9/9/9/9/2EHK4 w - - 0 1');
		expect(pos.board[square(2, 9)]).toEqual({ side: 'red', kind: 'elephant' });
		expect(pos.board[square(3, 9)]).toEqual({ side: 'red', kind: 'horse' });
	});

	it('rejects malformed text', () => {
		for (const bad of [
			'',
			'3k5/9/9/9/9/9/9/9/4K4 w',
			'3k6/9/9/9/9/9/9/9/9/4K4 w',
			'3k5/9/9/9/9/9/9/9/9/4X4 w',
			'3k5/9/9/9/9/9/9/9/9/4K4 x',
			'9/9/9/9/9/9/9/9/9/4K4 w',
		]) {
			expect(() => parseFen(bad)).toThrow(/FEN/);
		}
	});
});

describe('ICCS move keys', () => {
	it('counts files a..i from the left and ranks 0..9 from red', () => {
		expect(moveKey({ from: square(7, 7), to: square(4, 7) })).toBe('h2e2');
		expect(parseMoveKey('b9c7')).toEqual({ from: square(1, 0), to: square(2, 2) });
	});

	it('round-trips every pair of squares', () => {
		for (let from = 0; from < 90; from++) {
			for (let to = 0; to < 90; to++)
				expect(parseMoveKey(moveKey({ from, to }))).toEqual({ from, to });
		}
	});

	it('rejects a key that is not four ICCS characters', () => {
		for (const bad of ['', 'h2e', 'j2e2', 'h2e2x', 'H2E2'])
			expect(() => parseMoveKey(bad)).toThrow(/ICCS/);
	});
});
