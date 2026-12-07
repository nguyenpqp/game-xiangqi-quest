import { defineGame, type LevelRound } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import type { Scene } from 'phaser';
import { describe, expect, it } from 'vitest';
import { boosterLessonAt, GAME_MODE, GAME_SLUG, type Level, levelById, SAGA_SIZE } from '../config';
import { t } from '../i18n';
import {
	markHintUsed,
	playMove,
	type RoundState,
	startRound,
	undo,
	verdict,
} from '../logic/round-state';
import { parseFen, parseMoveKey } from '../logic/xiangqi';
import { boosters, profile } from '../persistence';
import { dropGame, keepGame, resumeRound, startLevel } from './match-round';
import { reportVerdict } from './round-report';
import { sagaProgress } from './saga-progress';
import { beginRound, endWelcome } from './welcome-round';

/** Black to move, mated: two red Chariots hold ranks 9 and 8. */
const BLACK_MATED = 'R3k4/R8/9/9/9/9/9/9/9/3K5 b - - 0 1';
/** Red to move, mated: two black Chariots hold ranks 0 and 1. */
const RED_MATED = '3k5/9/9/9/9/9/9/9/r8/r3K4 w - - 0 1';
/** Black to move with a full army left: no mate. */
const OPEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR b - - 0 1';

/** The first endless level: a full game. */
const ENDLESS = levelById(SAGA_SIZE + 1) as Level;

/** The endless full game standing as `fen` with `movesLeft` red moves left. */
function game(fen: string, movesLeft = 50): RoundState {
	return { ...startRound(ENDLESS, 1), position: parseFen(fen), movesLeft };
}

/** The board's round of the endless full game. */
const beginEndless = (ctx: Parameters<typeof beginRound>[1]): LevelRound =>
	beginRound(fakeBoard().scene, ctx, ENDLESS.id, () => false, true) as LevelRound;

/** The part of a Phaser scene a round drives: it records where the board went. */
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

/** The game with this one's Save and boosters, and no scenes. */
const withSave = () =>
	defineGame({
		gameSlug: GAME_SLUG,
		mode: GAME_MODE,
		strings: t,
		ui: fakeUi(),
		start: () => null,
		save: profile,
		boosters,
	});

/** A player who cleared saga levels 1 to 3 with 3, 2 and 1 stars and has every booster unlocked. */
async function sagaPlayer() {
	const run = await runGame(withSave());
	// Beginning the Scan lesson unlocks the last booster; leaving it is a quit that clears nothing.
	run.ctx.begin({ level: boosterLessonAt('scan'), play: () => undefined });
	for (const [level, stars] of [
		[1, 3],
		[2, 2],
		[3, 1],
	] as const) {
		run.ctx.begin({ level, play: () => undefined, home: () => undefined }).win({ stars });
		run.ui.tap('result', 'home');
		await run.settle();
	}
	const saga = () => {
		const progress = sagaProgress(run.ctx);
		return {
			next: progress.next,
			stars: [1, 2, 3].map((id) => progress.stars(id)),
			wallet: ['hint', 'undo', 'scan'].map((id) => run.ctx.boosters.state(id)),
			save: run.ctx.save.get(),
		};
	};
	return { run, saga };
}

describe('an endless full game', () => {
	// Endless plays in the saga's own mode: a win clears the walked id, so the map's Endless node moves on.
	it('clears its level in the saga`s Progress on a win', async () => {
		const { run } = await sagaPlayer();
		const round = beginEndless(run.ctx);
		const won = game(BLACK_MATED);
		expect(verdict(won)).toBe('won');
		reportVerdict(round, won, () => undefined);
		await run.settle();
		expect(run.ui.open('result')?.host.outcome).toBe('cleared');
		expect(sagaProgress(run.ctx).stars(ENDLESS.id)).toBe(3);
		expect(run.ctx.progress.of(GAME_MODE).cleared(ENDLESS.id)).toBe(true);
	});

	// Two more moves mean nothing in a game of a hundred: a loss and a draw end with no revive gate.
	it('ends a loss and a draw on the failed result, with no revive gate', async () => {
		const { run } = await sagaPlayer();
		const lost = beginEndless(run.ctx);
		reportVerdict(lost, game(RED_MATED), () => undefined);
		await run.settle();
		expect(run.ui.open('reward')).toBeUndefined();
		expect(run.ui.open('result')?.host.outcome).toBe('failed');
		expect(run.ui.open('result')?.host.notes).toEqual([t('round.matedLoss')]);
		run.ui.tap('result', 'home');
		await run.settle();

		const drawn = beginEndless(run.ctx);
		const capped = game(OPEN, 0);
		expect(verdict(capped)).toBe('outOfMoves');
		reportVerdict(drawn, capped, () => undefined);
		await run.settle();
		expect(run.ui.open('reward')).toBeUndefined();
		expect(run.ui.open('result')?.host.notes).toEqual([t('match.draw')]);
	});
});

/** Central Cannon, Horse up on both sides: red to move. */
const OPENING = ['h2e2', 'h9g7', 'h0g2', 'b9c7'];
const opened = (): RoundState =>
	OPENING.reduce((s, key) => playMove(s, parseMoveKey(key)), startRound(ENDLESS, 42));
const kept = (state: RoundState) => ({
	level: state.level.id,
	seed: state.seed,
	moves: state.history,
	hintUsed: state.hintUsed,
});

// A phone may close the app at any time: the game must come back as it stood, Undo and the Hint's cost included.
describe('a full game played again from the Save', () => {
	it('comes back to the same board, trail, seed, moves left and Hint use', () => {
		const state = markHintUsed(opened());
		const back = resumeRound(ENDLESS, kept(state));
		expect(back).toMatchObject({
			position: state.position,
			trail: state.trail,
			seed: 42,
			movesLeft: state.movesLeft,
			redMoves: 2,
			hintUsed: true,
		});
		expect(back && undo(back).position).toEqual(undo(state).position);
	});

	// A kept game from another build or a hand edit must start a new game, never a broken board.
	it('is refused for another level or an illegal move, and stops with black to move', () => {
		const saved = kept(opened());
		expect(resumeRound(levelById(SAGA_SIZE + 2) as Level, saved)).toBeNull();
		expect(resumeRound(ENDLESS, { ...saved, moves: ['h2e2', 'a9a5'] })).toBeNull();
		// Kept as red's move landed: the scene plays the bot's seeded reply, the one the player saw.
		expect(resumeRound(ENDLESS, { ...saved, moves: ['h2e2'] })?.position.turn).toBe('black');
		expect(resumeRound(ENDLESS, { ...saved, moves: [] })).toMatchObject({ redMoves: 0 });
	});
});

// A full game lasts minutes and a phone closes apps in the background: the Save keeps it after each move.
describe('a kept full game', () => {
	it('comes back on the next session where it stood, and a new game starts once it is dropped', async () => {
		const { run } = await sagaPlayer();
		const first = startLevel(run.ctx, ENDLESS);
		const state = ['h2e2', 'h9g7'].reduce((s, k) => playMove(s, parseMoveKey(k)), first);
		keepGame(run.ctx, state);
		const again = await runGame(withSave(), { storage: run.ports.stored() });
		const back = startLevel(again.ctx, ENDLESS);
		expect(back.position).toEqual(state.position);
		expect(back.seed).toBe(first.seed);
		dropGame(again.ctx, SAGA_SIZE + 2);
		expect(startLevel(again.ctx, ENDLESS).position).toEqual(state.position);
		dropGame(again.ctx, ENDLESS.id);
		expect(startLevel(again.ctx, ENDLESS).history).toEqual([]);
	});

	// A Home tap during the mating move's animation must leave the move to play again, not a game that no longer loads.
	it('is not written once the game has ended: the Save keeps the move before', async () => {
		const { run } = await sagaPlayer();
		const state = playMove(startLevel(run.ctx, ENDLESS), parseMoveKey('h2e2'));
		keepGame(run.ctx, state);
		keepGame(run.ctx, game(BLACK_MATED));
		expect(startLevel(run.ctx, ENDLESS).position).toEqual(state.position);
	});

	it('is not resumed on another level', async () => {
		const { run } = await sagaPlayer();
		const state = playMove(startLevel(run.ctx, ENDLESS), parseMoveKey('h2e2'));
		keepGame(run.ctx, playMove(state, parseMoveKey('h9g7')));
		expect(startLevel(run.ctx, levelById(SAGA_SIZE + 2) as Level).history).toEqual([]);
	});
});

// The welcome is a score round; one in the saga's mode made the saga's Progress read empty, and the map draw every
// level past 1 as locked, until the next saga level began.
it('keeps the saga readable after a replay of the welcome', async () => {
	const { run } = await sagaPlayer();
	const { scene } = fakeBoard();
	const round = beginRound(scene, run.ctx, 0, () => false);
	await endWelcome(scene, run.ctx, round, true);
	expect(sagaProgress(run.ctx).next).toBe(4);
	expect(sagaProgress(run.ctx).stars(1)).toBe(3);
});
