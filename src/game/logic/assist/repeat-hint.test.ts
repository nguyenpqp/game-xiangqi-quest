import { expect, it } from 'vitest';
import { type Level, levelById, matchOf, REPEAT_FROM, TOP_RUNG, TOP_STRENGTH } from '../../config';
import { endgameBot, endgameSeed, matchBot, runToEnd } from '../bot';
import { playMove, startRound } from '../round-state';
import { allowedMoves, moveKey, parseMoveKey } from '../xiangqi';
import { startHint } from './hint';

/** Red's Chariot follows a loose black Horse between c7 and a6, up to red's third same chase (a0c0). */
const CHASE_FEN = '4k4/9/2n6/9/9/9/9/9/9/1R1K5 w';
const CHASE_LINE = ['b0c0', 'c7a6', 'c0a0', 'a6c7', 'a0c0', 'c7a6', 'c0a0', 'a6c7'];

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
		startRound({ ...matchOf(143, { rung: TOP_RUNG }), fen: PERPETUAL }),
	);
	expect(moveKey(runToEnd(matchBot(state.position, TOP_RUNG, state.seed + 8)))).toBe('a8a9');
	const hint = moveKey(runToEnd(startHint(state)));
	expect(hint).not.toBe('a8a9');
	expect(allowedMoves(state.trail, state.position).map(moveKey)).toContain(hint);
});

// From the second play-out of A whole game, the endgame rounds run under the repeat rules too, Hint included.
it('gives a saga endgame Hint the repeat rules allow', () => {
	const endgame = levelById(REPEAT_FROM) as Level;
	const state = [...CHECKS, ...CHECKS].reduce(
		(s, key) => playMove(s, parseMoveKey(key)),
		startRound({ ...endgame, fen: PERPETUAL }),
	);
	const seed = endgameSeed(PERPETUAL, state.history.length);
	expect(moveKey(runToEnd(endgameBot(state.position, TOP_STRENGTH, seed)))).toBe('a8a9');
	const hint = moveKey(runToEnd(startHint(state)));
	expect(hint).not.toBe('a8a9');
	expect(allowedMoves(state.trail, state.position).map(moveKey)).toContain(hint);
});

// Red's Chariot follows a loose black Horse: the Hint must not show the third same chase.
it('gives a full-game Hint that is no banned chase', () => {
	const state = CHASE_LINE.reduce(
		(s, key) => playMove(s, parseMoveKey(key)),
		startRound({ ...matchOf(143, { rung: TOP_RUNG }), fen: CHASE_FEN }),
	);
	const allowed = allowedMoves(state.trail, state.position).map(moveKey);
	expect(allowed).not.toContain('a0c0');
	expect(allowed).toContain(moveKey(runToEnd(startHint(state))));
});
