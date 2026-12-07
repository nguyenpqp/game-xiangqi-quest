import { defineGame } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import type { Scene } from 'phaser';
import { describe, expect, it } from 'vitest';
import { GAME_MODE, GAME_SLUG, type Level, levelById, SAGA_SIZE } from '../config';
import { t } from '../i18n';
import { playMove } from '../logic/round-state';
import { parseMoveKey } from '../logic/xiangqi';
import { profile } from '../persistence';
import { keepGame, resumeRound, startLevel } from './match-round';
import { beginRound } from './welcome-round';

/** The first endless level: a full game. */
const ENDLESS = levelById(SAGA_SIZE + 1) as Level;

// The map and the board both load the kept game on every launch: one that throws locks the player out.
describe('a kept game that does not load', () => {
	it('is none on a level that is no full game, with a move from an empty point, or a move that is no ICCS key', () => {
		const puzzle = levelById(5) as Level;
		expect(puzzle.kind).not.toBe('match');
		expect(resumeRound(puzzle, { level: 5, seed: 7, moves: [], hintUsed: false })).toBeNull();
		for (const key of ['e4e5', 'zz']) {
			const kept = { level: ENDLESS.id, seed: 7, moves: [key], hintUsed: false };
			expect(resumeRound(ENDLESS, kept)).toBeNull();
		}
	});
});

// Restart in Settings means "this game again from the start", not "back to where I was".
it('starts a new full game on the kit`s Restart', async () => {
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
	const moved = playMove(startLevel(run.ctx, ENDLESS), parseMoveKey('h2e2'));
	keepGame(run.ctx, moved);
	const went: unknown[] = [];
	const scene = {
		scene: {
			start: (key: string, data: unknown) => went.push([key, data]),
			restart: (data: unknown) => went.push(['restart', data]),
		},
	} as unknown as Scene;
	beginRound(scene, run.ctx, ENDLESS.id, () => false, true);
	run.ui.tap('hud', 'settings');
	run.ui.tap('settings', 'restart');
	await run.settle();
	expect(went).toEqual([['restart', { level: ENDLESS.id }]]);
	expect(run.ctx.save.get().game).toBeNull();
	expect(startLevel(run.ctx, ENDLESS).history).toEqual([]);
});
