import { describe, expect, it } from 'vitest';
import { type Level, levelById, pieceStage, SAGA_SIZE, TOP_RUNG } from '../../config';
import { matchBot, runToEnd } from '../bot';
import { startRound } from '../round-state';
import { startTrackCheck } from './hint';
import { hasIdleHint, showsBoosterRow, showsDanger, startHint } from './index';

const endless = (n: number): Level => levelById(SAGA_SIZE + n) as Level;

// The board keys these on the level id; an endless full game must give what a player past the saga expects.
it.each([1, 30])('endless full game %i has the booster row and no beginner aids', (n) => {
	const level = endless(n);
	expect(showsBoosterRow(level)).toBe(true);
	expect(showsDanger(level)).toBe(false);
	expect(hasIdleHint(level)).toBe(false);
	// Character-only pieces, as at the end of the saga.
	expect(pieceStage(level.id)).toBe(pieceStage(SAGA_SIZE));
});

describe('Hint and the off-track tip on a full game', () => {
	// A full game stores no line: the Hint is the strongest full-game bot playing red, from the game's own seed.
	it('hints the top rung move for red, at any rung of the bot', () => {
		const state = startRound(endless(1), 77);
		expect(runToEnd(startHint(state))).toEqual(runToEnd(matchBot(state.position, TOP_RUNG, 77)));
	});

	// The first move a player asks for teaches the opening: develop a piece, never walk the General out of its corner.
	it('never moves the General from the start position', () => {
		for (let seed = 1; seed <= 20; seed++) {
			const state = startRound(endless(1), seed);
			const { from } = runToEnd(startHint(state));
			expect(state.position.board[from]?.kind, `seed ${seed}`).not.toBe('general');
		}
	}, 30_000);

	// Near the cap a proof on a full board would run 30 000 nodes and still say nothing.
	it('never runs the proof, even with one move left', () => {
		const state = { ...startRound(endless(10)), movesLeft: 1 };
		expect(startTrackCheck(state).step(0)).toBe('unknown');
	});
});
