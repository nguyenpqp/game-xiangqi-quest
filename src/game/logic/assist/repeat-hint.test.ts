import { expect, it } from 'vitest';
import { type Level, levelById, matchOf, REPEAT_FROM, TOP_RUNG, TOP_STRENGTH } from '../../config';
import { endgameBot, endgameSeed, matchBot, runToEnd } from '../bot';
import { playMove, startRound } from '../round-state';
import { allowedMoves, moveKey, parseMoveKey, type Seen, seenAfter, seenAt } from '../xiangqi';
import { startHint } from './hint';

const at = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;
const seen = (key: string): Seen => ({ key, check: false, chased: [], move: null });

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

/**
 * From a rung-12 game: the Hint's search wants i2g4, which opens the i-file and lets the Chariot on i0 attack the loose
 * black Cannon on i3.
 */
const OPENS_CHASE = '1rbakabnr/9/1c7/p1p1p1p1p/9/4P4/P1P3P1c/7CB/9/RNBAKA1NR w - - 0 1';

// The Hint must not show the third same chase, even when it is the move its search likes best.
it('gives a full-game Hint that is no banned chase', () => {
	const start = startRound({ ...matchOf(143, { rung: TOP_RUNG }), fen: OPENS_CHASE });
	const best = parseMoveKey('i2g4');
	expect(moveKey(runToEnd(matchBot(start.position, TOP_RUNG, start.seed)))).toBe('i2g4');
	// Hand-built: red chased the Cannon through two loops (it stood on i4 before black's last move), black only fled.
	const into = seenAfter(start.position, best);
	const fled = { ...seenAt(start.position), move: { from: at('i4'), to: at('i3') } };
	const trail = [
		seen('s'),
		into,
		seen('b1'),
		{ ...seen('r1'), chased: [at('i4')] },
		{ ...seen('b2'), move: { from: at('i4'), to: at('i3') } },
		into,
		seen('b3'),
		{ ...seen('r2'), chased: [at('i4')] },
		fled,
	];
	const state = { ...start, trail };
	const allowed = allowedMoves(trail, start.position).map(moveKey);
	expect(allowed).not.toContain('i2g4');
	const hint = moveKey(runToEnd(startHint(state)));
	expect(hint).not.toBe('i2g4');
	expect(allowed).toContain(hint);
});
