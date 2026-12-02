import { describe, expect, it } from 'vitest';
import { MATCH_MOVE_CAP, matchLevel } from '../../config';
import { parseFen } from '../xiangqi';
import { type RoundState, startRound, verdict } from './index';

/** Red to have just moved, black to move, from `fen` with `movesLeft` red moves left. */
const after = (fen: string, movesLeft: number): RoundState => ({
	...startRound(matchLevel(2)),
	position: parseFen(fen),
	movesLeft,
});

/** Black to move with a full army left: no mate. */
const OPEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR b - - 0 1';
/** Black to move, mated: two red Chariots hold ranks 9 and 8. */
const MATED = 'R3k4/R8/9/9/9/9/9/9/9/3K5 b - - 0 1';

describe('a full game', () => {
	it('gives red the cap in moves', () => {
		expect(startRound(matchLevel(1)).movesLeft).toBe(MATCH_MOVE_CAP);
	});

	// The cap ends every endless game, repetition and perpetual check included; the round reports it as a draw.
	it('ends at the cap with no mate', () => {
		expect(verdict(after(OPEN, 0))).toBe('outOfMoves');
		expect(verdict(after(OPEN, 1))).toBeNull();
	});

	it('is won by a mate on the last move', () => {
		expect(verdict(after(MATED, 0))).toBe('won');
	});

	it('keeps the seed it starts with, so the bot of one game differs from the next', () => {
		expect(startRound(matchLevel(1), 123).seed).toBe(123);
		expect(startRound(matchLevel(1)).seed).toBe(matchLevel(1).id);
	});
});
