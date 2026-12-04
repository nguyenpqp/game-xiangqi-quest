import { expect, it } from 'vitest';
import { matchLevel, TOP_RUNG } from '../../config';
import { matchBot, runToEnd } from '../bot';
import { playMove, startRound } from '../round-state';
import { allowedMoves, moveKey, parseMoveKey } from '../xiangqi';
import { startHint } from './hint';

/**
 * Red's Chariot checks from a8 and a9 while the black General steps between e9 and e8. Black mates with i2-i0 once
 * the checks stop, so the third same check is the move the full-game Hint's search wants.
 */
const PERPETUAL = '4k4/R4n3/9/P8/8p/6p2/9/8r/7r1/5K3 w';
const CHECKS = ['a8a9', 'e9e8', 'a9a8', 'e8e9'];

// The Hint shows the player a move to play: a banned one would be refused on the board.
it('gives a full-game Hint the repeat rules allow', () => {
	const state = [...CHECKS, ...CHECKS].reduce(
		(s, key) => playMove(s, parseMoveKey(key)),
		startRound({ ...matchLevel(5), fen: PERPETUAL }),
	);
	expect(moveKey(runToEnd(matchBot(state.position, TOP_RUNG, state.seed + 8)))).toBe('a8a9');
	const hint = moveKey(runToEnd(startHint(state)));
	expect(hint).not.toBe('a8a9');
	expect(allowedMoves(state.trail, state.position).map(moveKey)).toContain(hint);
});
