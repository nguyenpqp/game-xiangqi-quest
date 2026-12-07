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
		expect(run.ctx.save.get()).toEqual({ gamesPlayed: 0, failStreaks: {}, game: null });
	});

	it('keeps the plays across a restart', async () => {
		const first = await runGame(game);
		first.ctx.save.update((s) => ({ ...s, gamesPlayed: s.gamesPlayed + 1 }));
		const again = await runGame(game, { storage: first.ports.stored() });
		expect(again.ctx.save.get().gamesPlayed).toBe(1);
	});

	it('reads a broken field as zero and drops a broken streak', async () => {
		const data = { gamesPlayed: -4, failStreaks: { 3: 2, 4: -1, 5: 'x' } };
		const storage = { [SAVE_KEY]: JSON.stringify({ v: 6, data }) };
		const run = await runGame(game, { storage });
		expect(run.ctx.save.get()).toEqual({ gamesPlayed: 0, failStreaks: { 3: 2 }, game: null });
	});

	// A version 1 to 4 streak counts fails on a level that the same id no longer names: A whole game moved endless
	// from 133 to 143, and a streak there now drives the stuck rule of a saga play-out.
	it.each([1, 2, 3, 4])(
		'starts the fail streaks of a version %i save again and keeps its plays',
		async (v) => {
			const data = { gamesPlayed: 9, failStreaks: { 3: 2, 40: 5 } };
			const storage = { [SAVE_KEY]: JSON.stringify({ v, data }) };
			const run = await runGame(game, { storage });
			expect(run.ctx.save.get()).toEqual({ gamesPlayed: 9, failStreaks: {}, game: null });
		},
	);

	// A broken kept game must not throw on the map or the board: it reads as no game, and the rest of the save stays.
	it.each([
		{ seed: -1, moves: ['h2e2'] },
		...['zz', '', 'h2e2x', 'H7E7'].map((key) => ({ seed: 7, moves: ['h2e2', key] })),
	])('reads a broken kept game as none: %j', async ({ seed, moves }) => {
		const kept = { level: 150, seed, moves, hintUsed: false };
		const data = { gamesPlayed: 2, failStreaks: {}, game: kept };
		const storage = { [SAVE_KEY]: JSON.stringify({ v: 6, data }) };
		const run = await runGame(game, { storage });
		expect(run.ctx.save.get()).toEqual({ ...data, game: null });
	});

	// A version 5 streak past the saga counted fails on an endless puzzle or endgame. Kept, a streak of 4 would start
	// that level's full game two rungs low; the saga's streaks still mean the same levels.
	it('drops the endless streaks of a version 5 save and keeps its saga ones', async () => {
		const data = { gamesPlayed: 9, failStreaks: { 3: 2, 142: 3, 143: 4, 200: 1 } };
		const storage = { [SAVE_KEY]: JSON.stringify({ v: 5, data }) };
		const run = await runGame(game, { storage });
		expect(run.ctx.save.get()).toEqual({
			gamesPlayed: 9,
			failStreaks: { 3: 2, 142: 3 },
			game: null,
		});
	});

	it('reads a version 6 save back unchanged', async () => {
		const kept = { level: 150, seed: 7, moves: ['h2e2', 'h9g7'], hintUsed: true };
		const data = { gamesPlayed: 9, failStreaks: { 3: 2, 150: 5 }, game: kept };
		const storage = { [SAVE_KEY]: JSON.stringify({ v: 6, data }) };
		const run = await runGame(game, { storage });
		expect(run.ctx.save.get()).toEqual(data);
	});
});
