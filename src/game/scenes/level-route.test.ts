import { defineGame } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import { expect, it } from 'vitest';
import {
	endgameLevels,
	endlessLevels,
	GAME_SLUG,
	SAGA_SIZE,
	sagaLevels,
	WELCOME_LEVEL,
} from '../config';
import { t } from '../i18n';
import { playMove, startRound, verdict } from '../logic/round-state';
import { legalMoves, parseMoveKey } from '../logic/xiangqi';
import { isOpen, levelOfNode, playableLevel } from './level-route';
import { ENDLESS_NODE } from './map-layout';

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

it('opens the Endless node only once the last saga level is cleared', async () => {
	const { ctx } = await boot();
	expect(isOpen(ENDLESS_NODE, ctx.progress.next)).toBe(false);
	ctx.begin({ level: SAGA_SIZE, play: () => undefined }).win({ stars: 1 });
	expect(isOpen(ENDLESS_NODE, ctx.progress.next)).toBe(true);
	expect(levelOfNode(ENDLESS_NODE, ctx.progress.next)).toBe(SAGA_SIZE + 1);
});

it('plays a saga node as its own level and the Endless node as the next walked id', () => {
	expect(levelOfNode(7, 20)).toBe(7);
	expect(levelOfNode(ENDLESS_NODE, ENDLESS_NODE + 1)).toBe(ENDLESS_NODE + 1);
});

// Endless play must feel like real chess without losing the short puzzle rhythm: every other step is an endgame.
it('alternates an endless puzzle with an endgame vs the bot after the saga, each bank in order and again past its end', () => {
	const first = endlessLevels[0];
	expect(playableLevel(ENDLESS_NODE)).toEqual({ ...first, id: ENDLESS_NODE });
	expect(playableLevel(ENDLESS_NODE + 1)).toEqual({ ...endgameLevels[0], id: ENDLESS_NODE + 1 });
	expect(playableLevel(ENDLESS_NODE + 2)?.fen).toBe(endlessLevels[1]?.fen);
	expect(playableLevel(ENDLESS_NODE + 3)?.fen).toBe(endgameLevels[1]?.fen);
	const puzzleWrap = ENDLESS_NODE + 2 * endlessLevels.length;
	expect(playableLevel(puzzleWrap - 2)?.fen).toBe(endlessLevels.at(-1)?.fen);
	expect(playableLevel(puzzleWrap)?.fen).toBe(first?.fen);
	expect(playableLevel(puzzleWrap)?.id).toBe(puzzleWrap);
	const endgameWrap = ENDLESS_NODE + 1 + 2 * endgameLevels.length;
	expect(playableLevel(endgameWrap - 2)?.fen).toBe(endgameLevels.at(-1)?.fen);
	expect(playableLevel(endgameWrap)?.fen).toBe(endgameLevels[0]?.fen);
});

it('rotates the bot from Strength 1 to 5 across the endgames, and keeps the rotation past the bank end', () => {
	const strengths = Array.from(
		{ length: 12 },
		(_, i) => playableLevel(ENDLESS_NODE + 1 + 2 * i)?.bot,
	);
	expect(strengths).toEqual([1, 2, 3, 4, 5, 1, 2, 3, 4, 5, 1, 2]);
	expect(playableLevel(ENDLESS_NODE + 1 + 2 * endgameLevels.length)?.bot).toBe(1);
});

it('serves the welcome at 0 and the saga as it is, and refuses other ids below 1', () => {
	expect(playableLevel(1)).toBe(sagaLevels[0]);
	expect(playableLevel(SAGA_SIZE)).toBe(sagaLevels.at(-1));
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
