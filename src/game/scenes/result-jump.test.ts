import { defineGame, type LevelRound } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import type { Scene } from 'phaser';
import { expect, it } from 'vitest';
import { GAME_MODE, GAME_SLUG } from '../config';
import { t } from '../i18n';
import { jumpOf, jumpTarget, takeJump } from './result-jump';
import { SCENE_MAP } from './scene-keys';
import { beginRound } from './welcome-round';

/** The part of a Phaser scene a round drives: it records where the board went. */
function fakeBoard() {
	const went: unknown[] = [];
	const scene = {
		scene: {
			start: (key: string, data: unknown) => went.push([key, data]),
			restart: (data: unknown) => went.push(['restart', data]),
		},
	} as unknown as Scene;
	return { scene, went };
}

/** A player who cleared levels 1 to 3, so level 4 is the highest open one. */
async function clearedThree() {
	const run = await runGame(
		defineGame({
			gameSlug: GAME_SLUG,
			mode: GAME_MODE,
			strings: t,
			ui: fakeUi(),
			start: () => null,
		}),
	);
	const { scene, went } = fakeBoard();
	const play = (level: number) => beginRound(scene, run.ctx, level, () => false) as LevelRound;
	const shown = () => {
		const host = run.ui.open('result')?.host;
		if (host === undefined) throw new Error('no result open');
		return host;
	};
	for (const level of [1, 2, 3]) {
		play(level).win({ stars: 3 });
		run.ui.tap('result', 'replay');
	}
	went.length = 0;
	expect(run.ctx.progress.next).toBe(4);
	return { run, play, shown, went };
}

it('offers the highest open level only when a level lies between it and the next one', () => {
	expect(jumpTarget(1, 4)).toBe(4);
	expect(jumpTarget(2, 4)).toBe(4);
	expect(jumpTarget(3, 4)).toBeNull();
	expect(jumpTarget(4, 5)).toBeNull();
});

it('a won replay of an older level keeps Next to the next level and adds the jump to the highest', async () => {
	const { run, play, shown, went } = await clearedThree();
	play(1).win({ stars: 3 });
	const host = shown();
	expect(host.actions.map((a) => a.id)).toContain('next');
	expect(jumpOf(host)).toBe(4);
	run.ui.tap('result', 'next');
	expect(went).toEqual([[SCENE_MAP, { playAfter: 2 }]]);

	play(1).win({ stars: 3 });
	takeJump(shown());
	expect(run.ui.open('result')).toBeUndefined();
	expect(went.at(-1)).toEqual([SCENE_MAP, { playAfter: 4 }]);
});

it('a jump not taken does not leak into the next round', async () => {
	const { run, play, went } = await clearedThree();
	play(1).win({ stars: 3 });
	run.ui.tap('result', 'replay');
	play(2).win({ stars: 3 });
	run.ui.tap('result', 'next');
	expect(went.at(-1)).toEqual([SCENE_MAP, { playAfter: 3 }]);
});

it('the frontier level and the one just before it show no jump: Next already goes there', async () => {
	const { run, play, shown } = await clearedThree();
	play(3).win({ stars: 3 });
	expect(jumpOf(shown())).toBeNull();
	run.ui.tap('result', 'replay');
	play(4).win({ stars: 3 });
	expect(run.ctx.progress.next).toBe(5);
	expect(jumpOf(shown())).toBeNull();
});

it('a lost replay shows no jump', async () => {
	const { play, shown } = await clearedThree();
	play(1).fail('objective_unmet');
	expect(jumpOf(shown())).toBeNull();
});
