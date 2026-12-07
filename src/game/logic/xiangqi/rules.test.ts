import { describe, expect, it } from 'vitest';
import { moveKey, parseFen, START_FEN } from './fen';
import { legalCaptures, legalMoves } from './rules';

describe('legalCaptures: the moves a search plays past its depth', () => {
	it('gives only legal moves that take a piece: a pinned Chariot takes along its file, not across', () => {
		const pinned = parseFen('4k4/9/9/9/4r4/9/9/9/2p1R1p2/4K4 w');
		expect(legalCaptures(pinned).map(moveKey)).toEqual(['e1e5']);
	});

	it('matches the captures of legalMoves, in the same order', () => {
		const position = parseFen(START_FEN);
		const captures = legalMoves(position).filter((m) => position.board[m.to]);
		expect(captures.length).toBeGreaterThan(0);
		expect(legalCaptures(position)).toEqual(captures);
	});
});
