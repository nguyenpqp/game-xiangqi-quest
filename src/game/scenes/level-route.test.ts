import { defineGame } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import { expect, it } from 'vitest';
import { endlessLevels, GAME_SLUG, sagaLevels } from '../config';
import { t } from '../i18n';
import { isOpen, levelOfNode, playableLevel } from './level-route';
import { ENDLESS_NODE, SAGA_COUNT } from './map-layout';

async function boot() {
	return runGame(defineGame({ gameSlug: GAME_SLUG, strings: t, ui: fakeUi(), start: () => null }));
}

it('opens level 1 on a fresh save and locks the rest, then opens level 2 after clearing 1', async () => {
	const { ctx } = await boot();
	const open = () =>
		Array.from({ length: ENDLESS_NODE }, (_, i) => i + 1).filter((id) =>
			isOpen(id, ctx.progress.next),
		);
	expect(open()).toEqual([1]);
	ctx.begin({ level: 1, play: () => undefined }).win({ stars: 2 });
	expect(open()).toEqual([1, 2]);
	expect(ctx.progress.stars(1)).toBe(2);
});

it('opens the Endless node only once level 60 is cleared', async () => {
	const { ctx } = await boot();
	expect(isOpen(ENDLESS_NODE, ctx.progress.next)).toBe(false);
	ctx.begin({ level: SAGA_COUNT, play: () => undefined }).win({ stars: 1 });
	expect(isOpen(ENDLESS_NODE, ctx.progress.next)).toBe(true);
	expect(levelOfNode(ENDLESS_NODE, ctx.progress.next)).toBe(61);
});

it('plays a saga node as its own level and the Endless node as the next walked id', () => {
	expect(levelOfNode(7, 20)).toBe(7);
	expect(levelOfNode(ENDLESS_NODE, 62)).toBe(62);
});

it('walks the endless bank in order after 60 and starts it again past its end', () => {
	const first = endlessLevels[0];
	expect(playableLevel(61)).toEqual({ ...first, id: 61 });
	expect(playableLevel(62)?.fen).toBe(endlessLevels[1]?.fen);
	const wrap = 61 + endlessLevels.length;
	expect(playableLevel(wrap - 1)?.fen).toBe(endlessLevels.at(-1)?.fen);
	expect(playableLevel(wrap)?.fen).toBe(first?.fen);
	expect(playableLevel(wrap)?.id).toBe(wrap);
});

it('serves the saga as it is and refuses ids below 1', () => {
	expect(playableLevel(1)).toBe(sagaLevels[0]);
	expect(playableLevel(60)).toBe(sagaLevels[59]);
	expect(playableLevel(0)).toBeUndefined();
	expect(playableLevel(1.5)).toBeUndefined();
});
