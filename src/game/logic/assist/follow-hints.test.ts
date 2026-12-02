import { describe, expect, it } from 'vitest';
import { endgameLevels, endlessLevels, type Level, sagaLevels } from '../../config';
import { chooseMoveSync } from '../bot';
import { playMove, startRound, verdict } from '../round-state';
import { startHint } from './index';

/** Plays the hinted move on every red turn and the bot's reply, seeded as the board scene seeds it. */
function followHints(level: Level) {
	let state = startRound(level);
	for (;;) {
		const run = startHint(state);
		let move = run.step(Number.POSITIVE_INFINITY);
		while (!move) move = run.step(Number.POSITIVE_INFINITY);
		state = playMove(state, move);
		const end = verdict(state);
		if (end) return { end, redMoves: state.redMoves };
		const { position, history } = state;
		state = playMove(
			state,
			chooseMoveSync(level, position, history, { seed: level.id + history.length }),
		);
		const after = verdict(state);
		if (after) return { end: after, redMoves: state.redMoves };
	}
}

// The 3-fail guide and a Hint from the first move must never lead a beginner into a loss; an endgame seeds its bot
// and hint from its start, so this one play-out holds on every walk of the bank.
describe('following every hint from the first move', () => {
	it.each(
		[...sagaLevels, ...endlessLevels, ...endgameLevels].map((l) => [l.kind, l.id, l] as const),
	)(
		'wins the %s at level %i within its move limit',
		(_, __, level) => {
			const { end, redMoves } = followHints(level);
			expect(end).toBe('won');
			expect(redMoves).toBeLessThanOrEqual(level.moveLimit);
		},
		// An endgame runs a full search on every move of both sides.
		30_000,
	);
});
