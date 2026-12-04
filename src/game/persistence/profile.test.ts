import { defineGame } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import { describe, expect, it } from 'vitest';
import { GAME_SLUG } from '../config';
import { t } from '../i18n';
import { profile } from './profile';

const SAVE_KEY = `nibbleverse.${GAME_SLUG}.save.v1`;

const game = defineGame({
	gameSlug: GAME_SLUG,
	strings: t,
	ui: fakeUi(),
	start: () => null,
	save: profile,
});

describe('the save of xiangqi-quest', () => {
	it('starts a fresh device at zero plays', async () => {
		const run = await runGame(game);
		expect(run.ctx.save.get()).toEqual({ gamesPlayed: 0, failStreaks: {}, freeHints: [] });
	});

	it('keeps the plays across a restart', async () => {
		const first = await runGame(game);
		first.ctx.save.update((s) => ({ ...s, gamesPlayed: s.gamesPlayed + 1 }));
		const again = await runGame(game, { storage: first.ports.stored() });
		expect(again.ctx.save.get().gamesPlayed).toBe(1);
	});

	it('reads a broken field as zero and drops a broken streak or free Hint', async () => {
		const data = {
			gamesPlayed: -4,
			failStreaks: { 3: 2, 4: -1, 5: 'x' },
			freeHints: [133, -1, 'x'],
		};
		const storage = { [SAVE_KEY]: JSON.stringify({ v: 5, data }) };
		const run = await runGame(game, { storage });
		expect(run.ctx.save.get()).toEqual({ gamesPlayed: 0, failStreaks: { 3: 2 }, freeHints: [133] });
	});

	// A version 1 to 4 streak counts fails on a level that the same id no longer names: A whole game moved endless
	// from 133 to 143, and a streak there now drives the stuck rule of a saga play-out.
	it.each([1, 2, 3, 4])(
		'starts the fail streaks of a version %i save again and keeps its plays',
		async (v) => {
			const data = { gamesPlayed: 9, failStreaks: { 3: 2, 40: 5 } };
			const storage = { [SAVE_KEY]: JSON.stringify({ v, data }) };
			const run = await runGame(game, { storage });
			expect(run.ctx.save.get()).toEqual({ gamesPlayed: 9, failStreaks: {}, freeHints: [] });
		},
	);

	it('reads a version 5 save back unchanged', async () => {
		const data = { gamesPlayed: 9, failStreaks: { 3: 2, 40: 5 }, freeHints: [40] };
		const storage = { [SAVE_KEY]: JSON.stringify({ v: 5, data }) };
		const run = await runGame(game, { storage });
		expect(run.ctx.save.get()).toEqual(data);
	});
});
