import { describe, expect, it } from 'vitest';
import { type Level, levelById, matchOf, SAGA_SIZE, sagaLevels, versusBot } from '../../config';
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

	// An endless full game is as stuck-prone as a saga one: the rule lowers its rung too, and the top rung's
	// Hint mates rung 1 (the ladder's 12-1 pair), so the bottom of the rule still leaves a win.
	it('eases the last saga play-out and an endless full game alike', () => {
		const last = sagaLevels[SAGA_SIZE - 1] as Level;
		expect(versusBot(eased(last, 2).level)).toBe((versusBot(last) as number) - 1);
		const endless = levelById(SAGA_SIZE + 40) as Level;
		expect(versusBot(endless)).toBe(12);
		expect(eased(endless, 2).level).toMatchObject({ kind: 'match', bot: 11 });
		expect(eased(endless, 99)).toMatchObject({ level: { bot: 1 }, freeHint: true });
	});
});

// A play-out has no stored line for the fail guide to play: the stuck rule eases it instead.
describe('the fail guide on a play-out', () => {
	it('is off on a saga endgame and on every full game, the endless ones included', () => {
		expect(failGuide(endgameAt(3), 3)).toBe('none');
		expect(failGuide(matchOf(142, { rung: 4 }), 3)).toBe('none');
		expect(failGuide(levelById(SAGA_SIZE + 1) as Level, 3)).toBe('none');
	});

	it('stays on a puzzle', () => {
		expect(failGuide(sagaLevels[0] as Level, 3)).toBe('everyMove');
	});
});
