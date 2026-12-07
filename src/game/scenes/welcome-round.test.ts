import { defineGame } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import type { Scene } from 'phaser';
import { expect, it } from 'vitest';
import { GAME_MODE, GAME_SLUG } from '../config';
import { t } from '../i18n';
import { profile } from '../persistence';
import { SCENE_MAP } from './scene-keys';
import { beginRound, endWelcome } from './welcome-round';

/** The part of a Phaser scene the welcome's round drives: it records where the board went. */
function fakeBoard() {
	const went: unknown[] = [];
	const scene = {
		sys: { isActive: () => true },
		scene: {
			start: (key: string, data: unknown) => went.push([key, data]),
			restart: (data: unknown) => went.push(['restart', data]),
		},
	} as unknown as Scene;
	return { scene, went };
}

it('plays the welcome without touching Progress or the best; only the first win walks to level 1 and starts it', async () => {
	const run = await runGame(
		defineGame({
			gameSlug: GAME_SLUG,
			mode: GAME_MODE,
			strings: t,
			ui: fakeUi(),
			start: () => null,
			save: profile,
		}),
	);
	const { scene, went } = fakeBoard();
	for (const _ of [1, 2]) {
		const round = beginRound(scene, run.ctx, 0, () => false);
		await endWelcome(scene, run.ctx, round, true);
	}
	expect(went).toEqual([
		[SCENE_MAP, { walkFrom: 0, playAfter: 1 }],
		[SCENE_MAP, {}],
	]);
	expect(run.ctx.progress.next).toBe(1);
	expect(run.ctx.best).toBe(0);
	expect(run.ui.open('result')).toBeUndefined();
});

it('starts the welcome again after a loss, so it cannot leave the player stuck', async () => {
	const run = await runGame(
		defineGame({ gameSlug: GAME_SLUG, strings: t, ui: fakeUi(), start: () => null, save: profile }),
	);
	const { scene, went } = fakeBoard();
	await endWelcome(
		scene,
		run.ctx,
		beginRound(scene, run.ctx, 0, () => false),
		false,
	);
	expect(went).toEqual([['restart', { level: 0 }]]);
	expect(run.ctx.seen.has('welcome.cleared')).toBe(false);
});
