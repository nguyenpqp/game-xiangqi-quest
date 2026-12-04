import { describe, expect, it } from 'vitest';
import { type Level, matchOf, sagaLevels } from '../../config';
import { eased } from './stuck';

const endgameAt = (strength: number): Level => {
	const level = sagaLevels.find((l) => l.kind === 'endgame' && l.bot === strength);
	if (!level) throw new Error(`no saga endgame at Strength ${strength}`);
	return level;
};

// A play-out has no stored line for the fail guide, so a player who keeps losing must meet a weaker bot, then a free
// Hint, or stay stuck on the level for good.
describe('the stuck rule', () => {
	it('lowers the bot one step per 2 fails in a row, down to 1', () => {
		const level = endgameAt(3);
		expect([0, 1, 2, 3, 4, 5, 6, 9].map((n) => eased(level, n).level.bot)).toEqual([
			3, 3, 2, 2, 1, 1, 1, 1,
		]);
	});

	it('frees the Hint after 2 more fails at the lowest bot, not before', () => {
		const level = endgameAt(3);
		expect([3, 4, 5].map((n) => eased(level, n).freeHint)).toEqual([false, false, false]);
		expect(eased(level, 6).freeHint).toBe(true);
		expect([0, 1, 2].map((n) => eased(endgameAt(1), n).freeHint)).toEqual([false, false, true]);
	});

	it('eases a full game by its rung and keeps it a full game', () => {
		const { level } = eased(matchOf(142, { rung: 4 }), 2);
		expect(level).toMatchObject({ kind: 'match', bot: 3 });
	});

	it('leaves a puzzle as it is: its fail guide plays the stored line', () => {
		const puzzle = sagaLevels[0] as Level;
		expect(eased(puzzle, 9)).toEqual({ level: puzzle, freeHint: false });
	});
});
