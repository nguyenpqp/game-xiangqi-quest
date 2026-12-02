import { defineGame } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import { expect, it } from 'vitest';
import { endlessLevels, GAME_SLUG, sagaLevels, WELCOME_LEVEL } from '../config';
import { t } from '../i18n';
import { playMove, startRound, verdict } from '../logic/round-state';
import { legalMoves, parseMoveKey } from '../logic/xiangqi';
import { isOpen, levelOfNode, playableLevel } from './level-route';
import { ENDLESS_NODE, SAGA_COUNT } from './map-layout';

async function boot() {
	return runGame(defineGame({ gameSlug: GAME_SLUG, strings: t, ui: fakeUi(), start: () => null }));
}

it('opens the welcome and level 1 on a fresh save and locks the rest, then opens level 2 after clearing 1', async () => {
	const { ctx } = await boot();
	const open = () =>
		Array.from({ length: ENDLESS_NODE + 1 }, (_, i) => i).filter((id) =>
			isOpen(id, ctx.progress.next),
		);
	expect(open()).toEqual([0, 1]);
	ctx.begin({ level: 1, play: () => undefined }).win({ stars: 2 });
	expect(open()).toEqual([0, 1, 2]);
	expect(ctx.progress.stars(1)).toBe(2);
});

it('opens the Endless node only once level 100 is cleared', async () => {
	const { ctx } = await boot();
	expect(isOpen(ENDLESS_NODE, ctx.progress.next)).toBe(false);
	ctx.begin({ level: SAGA_COUNT, play: () => undefined }).win({ stars: 1 });
	expect(isOpen(ENDLESS_NODE, ctx.progress.next)).toBe(true);
	expect(levelOfNode(ENDLESS_NODE, ctx.progress.next)).toBe(101);
});

it('plays a saga node as its own level and the Endless node as the next walked id', () => {
	expect(levelOfNode(7, 20)).toBe(7);
	expect(levelOfNode(ENDLESS_NODE, 102)).toBe(102);
});

it('walks the endless bank in order after 100 and starts it again past its end', () => {
	const first = endlessLevels[0];
	expect(playableLevel(101)).toEqual({ ...first, id: 101 });
	expect(playableLevel(102)?.fen).toBe(endlessLevels[1]?.fen);
	const wrap = 101 + endlessLevels.length;
	expect(playableLevel(wrap - 1)?.fen).toBe(endlessLevels.at(-1)?.fen);
	expect(playableLevel(wrap)?.fen).toBe(first?.fen);
	expect(playableLevel(wrap)?.id).toBe(wrap);
});

it('serves the welcome at 0 and the saga as it is, and refuses other ids below 1', () => {
	expect(playableLevel(1)).toBe(sagaLevels[0]);
	expect(playableLevel(100)).toBe(sagaLevels[99]);
	expect(playableLevel(0)).toBe(WELCOME_LEVEL);
	expect(playableLevel(-1)).toBeUndefined();
	expect(playableLevel(1.5)).toBeUndefined();
});

it('wins the welcome with its one guided move, so a new player clears it at the first try', () => {
	const start = startRound(WELCOME_LEVEL);
	const move = parseMoveKey(WELCOME_LEVEL.solution[0] as string);
	expect(legalMoves(start.position, move.from)).toContainEqual(move);
	expect(verdict(playMove(start, move))).toBe('won');
});
