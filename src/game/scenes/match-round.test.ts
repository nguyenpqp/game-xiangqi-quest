import { defineGame, type LevelRound } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import type { Scene } from 'phaser';
import { describe, expect, it } from 'vitest';
import {
	boosterLessonAt,
	GAME_MODE,
	GAME_SLUG,
	MATCH_MODE,
	matchLevel,
	PICKER_RUNGS,
	type Strength,
	TOP_RUNG,
} from '../config';
import { t } from '../i18n';
import { type RoundState, startRound, verdict } from '../logic/round-state';
import { parseFen } from '../logic/xiangqi';
import { boosters, profile } from '../persistence';
import { roundRecord } from './assists/round-assists';
import { beginMatch } from './match-round';
import { jumpOf } from './result-jump';
import { reportVerdict } from './round-report';
import { sagaProgress } from './saga-progress';
import { SCENE_MAP } from './scene-keys';
import { beginRound, endWelcome } from './welcome-round';

/** Black to move, mated: two red Chariots hold ranks 9 and 8. */
const BLACK_MATED = 'R3k4/R8/9/9/9/9/9/9/9/3K5 b - - 0 1';
/** Red to move, mated: two black Chariots hold ranks 0 and 1. */
const RED_MATED = '3k5/9/9/9/9/9/9/9/r8/r3K4 w - - 0 1';
/** Black to move with a full army left: no mate. */
const OPEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR b - - 0 1';

/** A full game at `d` that stands as `fen` with `movesLeft` red moves left. */
function game(d: Strength, fen: string, movesLeft = 50): RoundState {
	return { ...startRound(matchLevel(d), 1), position: parseFen(fen), movesLeft };
}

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

/** A player who cleared saga levels 1 to 3 with 3, 2 and 1 stars and has every booster unlocked. */
async function sagaPlayer() {
	const run = await runGame(
		defineGame({
			gameSlug: GAME_SLUG,
			mode: GAME_MODE,
			strings: t,
			ui: fakeUi(),
			start: () => null,
			save: profile,
			boosters,
		}),
	);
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

describe('a full game vs the bot', () => {
	// The bot's mode keeps its own Progress: a full game must never open, close or re-star a saga level.
	it('leaves saga progress, stars, the booster wallet and the Save as they were', async () => {
		const { run, saga } = await sagaPlayer();
		const before = saga();
		expect(before.next).toBe(4);
		expect(before.wallet.every((s) => s.kind === 'owned')).toBe(true);

		const { scene } = fakeBoard();
		const round = beginMatch(scene, run.ctx, 5, () => false);
		expect(['hint', 'undo', 'scan'].map((id) => run.ctx.boosters.state(id))).toEqual(before.wallet);
		const won = game(5, BLACK_MATED);
		expect(verdict(won)).toBe('won');
		// A first 3-star win of a saga level gives a Hint; a full game must not.
		roundRecord(run.ctx, won.level)?.ended(won);
		reportVerdict(round, won, () => undefined);
		await run.settle();

		expect(run.ui.open('result')?.host.outcome).toBe('cleared');
		expect(saga()).toEqual(before);
		expect(run.ctx.progress.of(MATCH_MODE).stars(5)).toBe(3);
	});

	// After a full game, bare `ctx.progress` is the bot's: a map that read it would draw the saga locked.
	it('makes bare ctx.progress the bot`s, while sagaProgress still reads the saga', async () => {
		const { run } = await sagaPlayer();
		const round = beginMatch(fakeBoard().scene, run.ctx, 2, () => false);
		reportVerdict(round, game(2, BLACK_MATED), () => undefined);
		await run.settle();
		expect(sagaProgress(run.ctx).next).toBe(4);
		expect(run.ctx.progress.next).not.toBe(4);
	});

	it('ends a loss and a draw on the failed result, with no revive gate', async () => {
		const { run } = await sagaPlayer();
		const lost = beginMatch(fakeBoard().scene, run.ctx, 3, () => false);
		reportVerdict(lost, game(3, RED_MATED), () => undefined);
		await run.settle();
		expect(run.ui.open('reward')).toBeUndefined();
		expect(run.ui.open('result')?.host.outcome).toBe('failed');
		expect(run.ui.open('result')?.host.notes).toEqual([t('round.matedLoss')]);
		run.ui.tap('result', 'home');
		await run.settle();

		const drawn = beginMatch(fakeBoard().scene, run.ctx, 3, () => false);
		const capped = game(3, OPEN, 0);
		expect(verdict(capped)).toBe('outOfMoves');
		reportVerdict(drawn, capped, () => undefined);
		await run.settle();
		expect(run.ui.open('reward')).toBeUndefined();
		expect(run.ui.open('result')?.host.notes).toEqual([t('match.draw')]);
	});

	it('names the bot`s level in place of "Level n"', async () => {
		const { run } = await sagaPlayer();
		beginMatch(fakeBoard().scene, run.ctx, 4, () => false);
		expect(run.ui.open('hud')?.host.levelText?.text).toBe(
			t('match.label', { level: PICKER_RUNGS[4], top: TOP_RUNG }),
		);
	});

	// Next climbs the levels; past the top there is no level 6, so it goes home to the map.
	it.each([
		[2, ['restart', { match: 3 }]],
		[5, [SCENE_MAP, {}]],
	] as const)('after a win at %i, Next goes to %j', async (d, to) => {
		const { run } = await sagaPlayer();
		const { scene, went } = fakeBoard();
		const round: LevelRound = beginMatch(scene, run.ctx, d, () => false);
		reportVerdict(round, game(d, BLACK_MATED), () => undefined);
		await run.settle();
		run.ui.tap('result', 'next');
		await run.settle();
		expect(went).toEqual([to]);
	});

	// A saga replay of level 1 offers a jump to level 4; bot level 1 shares the number, never the offer.
	it('shows no "Highest level" button left over from a saga replay', async () => {
		const { run } = await sagaPlayer();
		const { scene } = fakeBoard();
		beginRound(scene, run.ctx, 1, () => false);
		const round = beginMatch(scene, run.ctx, 1, () => false);
		reportVerdict(round, game(1, BLACK_MATED), () => undefined);
		await run.settle();
		const result = run.ui.open('result')?.host;
		expect(result?.level).toBe(1);
		expect(result && jumpOf(result)).toBeNull();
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
