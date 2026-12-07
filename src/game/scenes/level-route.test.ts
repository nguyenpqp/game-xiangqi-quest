import { defineGame } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import { expect, it } from 'vitest';
import { GAME_SLUG, SAGA_SIZE, sagaLevels, WELCOME_LEVEL } from '../config';
import { t } from '../i18n';
import { playMove, startRound, verdict } from '../logic/round-state';
import { legalMoves, parseMoveKey, START_FEN } from '../logic/xiangqi';
import { isOpen, levelOfNode, playableLevel, resumeNode } from './level-route';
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

// "tôi muốn màn endless thì bàn chơi hoàn chỉnh": every endless level is a whole game from the start, and the bot
// climbs from the saga boss's rung one step every 3 levels, so Next never runs out and never stops getting harder
// until the top.
it('serves every endless id as a full game from the start, its bot one rung up every 3 levels, flat at the top', () => {
	const boss = sagaLevels.at(-1);
	const rungs = Array.from({ length: 30 }, (_, i) => playableLevel(ENDLESS_NODE + i)?.bot);
	expect(rungs.slice(0, 7)).toEqual([4, 4, 4, 5, 5, 5, 6]);
	expect(rungs[0]).toBe(boss?.bot);
	expect(rungs.indexOf(12)).toBe(24);
	expect(playableLevel(ENDLESS_NODE + 500)).toMatchObject({
		id: ENDLESS_NODE + 500,
		kind: 'match',
		fen: START_FEN,
		goal: { type: 'mate' },
		bot: 12,
	});
});

// "Continue" must sit on the node a tap would resume, or the player taps it and starts a new game.
it('marks the node that resumes a kept game: its own saga node, or Endless for the next endless level', () => {
	expect(resumeNode(null, 150)).toBeNull();
	expect(resumeNode(140, 150)).toBe(140);
	expect(resumeNode(150, 150)).toBe(ENDLESS_NODE);
	expect(resumeNode(149, 150)).toBeNull();
	expect(resumeNode(140, 120)).toBeNull();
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
