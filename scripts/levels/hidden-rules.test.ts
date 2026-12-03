import { describe, expect, it } from 'vitest';
import { type Level, learnLevelOf } from '../../src/game/config/index.ts';
import { earlyRules } from './hidden-rules.ts';
import { problemsOf } from './verify.ts';

/** A Cannon level as the user met it: after g5e4 e7d7 the Cannon on d4 may not leave the file, and nothing said why. */
const OLD_PINNED_CANNON: Level = {
	id: learnLevelOf('cannon.screen'),
	kind: 'puzzle',
	fen: '9/9/4k3b/2P6/6N2/3C2p2/9/9/3K5/9 w - - 0 1',
	goal: { type: 'capture', square: 51 },
	moveLimit: 4,
	minMoves: 3,
	bot: 'line',
	solution: ['g5e4', 'e7d7', 'd1e1', 'd7d8', 'd4g4'],
};

// The user asked that a beginner never meet a rule before the level that teaches it, and that this level be easy.
describe('rules taught before they are met', () => {
	it('flags the old Cannon level, whose line pins the Cannon by the facing Generals in the Cannon chapter', () => {
		expect(earlyRules(OLD_PINNED_CANNON)).toContain('facing');
	});

	it('makes verify reject it, so a regenerated bank cannot bring it back', () => {
		expect(problemsOf(OLD_PINNED_CANNON).some((p) => p.includes('meets the facing rule'))).toBe(
			true,
		);
	});
});
