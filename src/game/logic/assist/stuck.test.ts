import { describe, expect, it } from 'vitest';
import {
	endgameLevels,
	type Level,
	matchLevel,
	matchOf,
	SAGA_SIZE,
	sagaLevels,
	versusBot,
} from '../../config';
import { failGuide } from '.';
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

	// Only the saga rows are proven to mate at every weaker Strength; an eased endless endgame could leave no win.
	it('eases the last saga play-out but leaves an endless one as it is', () => {
		const last = sagaLevels[SAGA_SIZE - 1] as Level;
		expect(versusBot(eased(last, 2).level)).toBe((versusBot(last) as number) - 1);
		const endless = endgameLevels.find((l) => (versusBot(l) ?? 0) > 1);
		if (!endless) throw new Error('no endless endgame above Strength 1');
		expect(eased(endless, 99)).toEqual({ level: endless, freeHint: false });
	});
});

// The stuck rule leaves an endless endgame as it is, so the fail guide, which the endgame Hint drives, must still help.
describe('the fail guide on a play-out', () => {
	it('guides every move of an endless endgame after 3 fails, but not of a saga play-out', () => {
		const endless = endgameLevels.find((l) => l.kind === 'endgame' && l.id > SAGA_SIZE);
		if (!endless) throw new Error('no endless endgame');
		expect(failGuide(endless, 3)).toBe('everyMove');
		expect(failGuide(endgameAt(3), 3)).toBe('none');
	});

	it("keeps the guide on a puzzle and off every full game, the picker's included", () => {
		expect(failGuide(sagaLevels[0] as Level, 3)).toBe('everyMove');
		expect(failGuide(matchOf(142, { rung: 4 }), 3)).toBe('none');
		expect(failGuide(matchLevel(1), 3)).toBe('none');
	});
});
