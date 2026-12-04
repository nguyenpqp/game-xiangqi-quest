import { describe, expect, it } from 'vitest';
import {
	endlessLevels,
	type Level,
	MATCH_LEVELS,
	matchLevel,
	pieceStage,
	TOP_RUNG,
} from '../../config';
import { matchBot, runToEnd } from '../bot';
import { startRound } from '../round-state';
import { startTrackCheck } from './hint';
import { hasIdleHint, showsBoosterRow, showsDanger, startHint } from './index';

// The board keys these on the level id; a full game's id must give what a player past the gate expects.
it.each(MATCH_LEVELS)('a full game at %i has the booster row and no beginner aids', (d) => {
	const level = matchLevel(d);
	expect(showsBoosterRow(level)).toBe(true);
	expect(showsDanger(level)).toBe(false);
	expect(hasIdleHint(level)).toBe(false);
	// Character-only pieces, as on an endless level.
	expect(pieceStage(level.id)).toBe(pieceStage((endlessLevels[0] as Level).id));
});

describe('Hint and the off-track tip on a full game', () => {
	// A full game stores no line: the Hint is the strongest full-game bot playing red, from the game's own seed.
	it('hints the top rung move for red, at any rung of the bot', () => {
		const state = startRound(matchLevel(1), 77);
		expect(runToEnd(startHint(state))).toEqual(runToEnd(matchBot(state.position, TOP_RUNG, 77)));
	});

	// Near the cap a proof on a full board would run 30 000 nodes and still say nothing.
	it('never runs the proof, even with one move left', () => {
		const state = { ...startRound(matchLevel(3)), movesLeft: 1 };
		expect(startTrackCheck(state).step(0)).toBe('unknown');
	});
});
