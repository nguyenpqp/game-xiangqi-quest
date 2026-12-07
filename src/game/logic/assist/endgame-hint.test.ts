import { describe, expect, it } from 'vitest';
import { type Level, levelById, PLAYOUT_FROM } from '../../config';
import { endgameBot, endgameSeed, runToEnd } from '../bot';
import { startRound } from '../round-state';
import { startTrackCheck } from './hint';
import { startHint } from './index';

describe('Hint and the off-track tip on an endgame', () => {
	const level = levelById(PLAYOUT_FROM) as Level;

	// An endgame stores no line; the hint is the engine the bank was proven with, playing red.
	it('hints the strongest endgame bot move for red', () => {
		const state = startRound(level);
		expect(level.solution).toEqual([]);
		expect(runToEnd(startHint(state))).toEqual(
			runToEnd(endgameBot(state.position, 5, endgameSeed(level.fen, 0))),
		);
	});

	// The bot is no perfect defender: a proof against every reply would call a winnable round lost.
	it('never says the round cannot be won, even with one move left', () => {
		const state = { ...startRound(level), movesLeft: 1 };
		expect(startTrackCheck(state).step(0)).toBe('unknown');
	});
});
