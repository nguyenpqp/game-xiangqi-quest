import { defineGame, type LevelRound } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import { describe, expect, it } from 'vitest';
import { GAME_SLUG, type Level, levelById } from '../../config';
import { t } from '../../i18n';
import {
	markHintUsed,
	playMove,
	type RoundState,
	stars,
	startRound,
} from '../../logic/round-state';
import { parseMoveKey } from '../../logic/xiangqi';
import { boosters, profile } from '../../persistence';
import type { BoosterId } from './booster-info';
import { BoosterLessons, type LessonBoard } from './booster-lesson';
import { showOwnedGuidance } from './owned-guidance';

const game = defineGame({
	gameSlug: GAME_SLUG,
	strings: t,
	ui: fakeUi(),
	start: () => null,
	save: profile,
	boosters,
});
const BUTTON_X: Record<BoosterId, number> = { hint: 120, undo: 360, scan: 600 };
const BOARD: LessonBoard = {
	button: (id) => ({ x: BUTTON_X[id] - 44, y: 1100, width: 88, height: 88 }),
	cell: (sq) => ({ x: (sq % 9) * 80, y: 300 + Math.floor(sq / 9) * 80, width: 80, height: 80 }),
};
/** The unlock grant in `boosters`: the trial must leave the player exactly this. */
const GRANT = 3;
const unlockAt = (id: BoosterId): number => boosters.items[id]?.unlockAt as number;
const UNLOCK: Record<BoosterId, number> = {
	hint: unlockAt('hint'),
	undo: unlockAt('undo'),
	scan: unlockAt('scan'),
};

async function boot(storage?: Record<string, string>) {
	const run = await runGame(game, storage ? { storage } : {});
	const begin = (id: number): LevelRound => run.ctx.begin({ level: id, play: () => undefined });
	return { run, begin };
}

/** What the booster button does in the board scene: the kit's tap, the use, then the lesson hears of it. */
type Run = Awaited<ReturnType<typeof boot>>['run'];

const tapBooster = (
	run: Run,
	lessons: BoosterLessons,
	id: BoosterId,
	use: () => void = () => undefined,
) =>
	run.ctx.boosters.tap(id, (handle) => {
		use();
		lessons.used(id, handle);
	});

/** One play of the unlock level, as the board scene runs it: the level's guidance shows again, then the lesson. */
async function playLesson(run: Run, begin: (id: number) => LevelRound, id: BoosterId) {
	const round = begin(UNLOCK[id]);
	showOwnedGuidance(run.ctx, levelById(UNLOCK[id]) as Level);
	const lessons = new BoosterLessons(run.ctx, round, BOARD);
	return { lessons, taught: lessons.teach(id) };
}

describe('a booster lesson', () => {
	for (const id of ['hint', 'undo', 'scan'] as const) {
		it(`opens on every play of level ${UNLOCK[id]}, opens only ${id}'s button, and its free trial never stacks`, async () => {
			const { run, begin } = await boot();
			// Each play must look like the first, so the level can be tested again and again.
			for (const _ of [1, 2]) {
				const { lessons, taught } = await playLesson(run, begin, id);
				await run.settle();
				const step = run.ui.open('tutorial')?.host.step;
				expect(step?.holes()).toEqual([BOARD.button(id)]);
				expect(step?.tip?.text).toBe(t(`lesson.booster.${id}`));
				expect(run.ctx.boosters.state(id)).toEqual({ kind: 'owned', count: GRANT });

				await tapBooster(run, lessons, id);
				if (id === 'hint') {
					const move = parseMoveKey(levelById(UNLOCK.hint)?.solution[0] as string);
					lessons.hintFound(move);
					await run.settle();
					lessons.tapped(move.from);
					await run.settle();
					lessons.tapped(move.to);
				}
				await run.settle();
				expect(run.ui.open('intro')?.host.title).toBe(t(`booster.${id}.name`));
				run.ui.tap('intro', 'ok');
				await taught;
				expect(run.ctx.boosters.state(id)).toEqual({ kind: 'owned', count: GRANT });
			}

			// A play left before the trial tap keeps nothing extra either.
			void (await playLesson(run, begin, id)).taught;
			await run.settle();
			expect(run.ui.open('tutorial')).toBeDefined();
			const again = await boot(run.ports.stored());
			expect(again.run.ctx.boosters.state(id)).toEqual({ kind: 'owned', count: GRANT });

			// Past its level, the lesson a player already saw stays shut.
			await new BoosterLessons(again.run.ctx, again.begin(UNLOCK[id] + 1), BOARD).teach(id);
			expect(again.run.ui.open('tutorial')).toBeUndefined();
		});
	}

	it('tops an empty wallet up to one for the trial, and leaves plays left before the tap at that one', async () => {
		const { run, begin } = await boot();
		begin(UNLOCK.undo);
		for (let i = 0; i < GRANT; i++) await run.ctx.boosters.tap('undo', () => undefined);
		expect(run.ctx.boosters.state('undo').kind).not.toBe('owned');
		for (const _ of [1, 2, 3]) {
			void (await playLesson(run, begin, 'undo')).taught;
			await run.settle();
		}
		expect(run.ctx.boosters.state('undo')).toEqual({ kind: 'owned', count: 1 });
	});

	it('waits while the booster is locked, and opens at a later level for a player who jumped there', async () => {
		const { run, begin } = await boot();
		await new BoosterLessons(run.ctx, begin(UNLOCK.hint - 1), BOARD).teach('hint');
		expect(run.ui.open('tutorial')).toBeUndefined();
		expect(run.ctx.boosters.state('hint')).toEqual({ kind: 'locked', level: UNLOCK.hint });

		void new BoosterLessons(run.ctx, begin(UNLOCK.scan), BOARD).teach('hint');
		await run.settle();
		expect(run.ui.open('tutorial')?.host.step?.holes()).toEqual([BOARD.button('hint')]);
	});

	it('plays the trial Hint at no star cost: the hinted level still clears with 3 stars', async () => {
		const { run, begin } = await boot();
		const level = levelById(UNLOCK.hint) as Level;
		const lessons = new BoosterLessons(run.ctx, begin(UNLOCK.hint), BOARD);
		void lessons.teach('hint');
		await run.settle();
		let state: RoundState = startRound(level);
		// The board scene's Hint: it marks the round as hinted unless the lesson's trial runs.
		const useHint = () => {
			if (!lessons.isTrial('hint')) state = markHintUsed(state);
		};
		await tapBooster(run, lessons, 'hint', useHint);
		await run.settle();
		// Until the arrow is found, the step keeps the board closed.
		expect(run.ui.open('tutorial')?.host.step?.holes()).toEqual([BOARD.button('hint')]);
		for (const key of level.solution) state = playMove(state, parseMoveKey(key));
		expect(stars(state)).toBe(3);

		await tapBooster(run, lessons, 'hint', useHint);
		expect(stars(state)).toBeLessThan(3);
	});

	it('on a level with a bait, makes the player play it, waits for black, then makes the player take it back', async () => {
		const { run, begin } = await boot();
		const bait = parseMoveKey('a1a2');
		run.ctx.seen.mark('tutorial.booster.hint');
		const lessons = new BoosterLessons(run.ctx, begin(UNLOCK.undo), BOARD, 'a1a2');
		lessons.start();
		await run.settle();
		const holes = () => run.ui.open('tutorial')?.host.step?.holes();
		expect(holes()).toEqual([BOARD.cell(bait.from)]);
		lessons.tapped(bait.from);
		await run.settle();
		expect(holes()).toEqual([BOARD.cell(bait.to)]);
		lessons.tapped(bait.to);
		await run.settle();
		// Black has not answered yet: Undo's step waits for the next red turn.
		lessons.onRedTurn(false);
		await run.settle();
		expect(run.ui.open('tutorial')).toBeDefined();
		expect(holes()).toBeUndefined();
		lessons.onRedTurn(true);
		await run.settle();
		expect(holes()).toEqual([BOARD.button('undo')]);
		await tapBooster(run, lessons, 'undo');
		await run.settle();
		run.ui.tap('intro', 'ok');
		await run.settle();
		expect(run.ctx.boosters.state('undo')).toEqual({ kind: 'owned', count: GRANT });
	});

	it('drops the bait once red already has a move to take back, so no step waits on a moved piece', async () => {
		const { run, begin } = await boot();
		run.ctx.seen.mark('tutorial.booster.hint');
		const lessons = new BoosterLessons(run.ctx, begin(UNLOCK.undo), BOARD, 'a1a2');
		lessons.onRedTurn(true);
		lessons.start();
		await run.settle();
		expect(run.ui.open('tutorial')?.host.step?.holes()).toEqual([BOARD.button('undo')]);
	});

	it('runs every lesson queued in one round to its card, and leaves no square to wait on', async () => {
		const { run, begin } = await boot();
		const lessons = new BoosterLessons(run.ctx, begin(UNLOCK.scan), BOARD);
		const move = parseMoveKey(levelById(UNLOCK.scan)?.solution[0] as string);
		const card = async (id: BoosterId) => {
			await run.settle();
			expect(run.ui.open('intro')?.host.title).toBe(t(`booster.${id}.name`));
			expect(lessons.describe()).toEqual({ trial: null, waitFor: null });
			run.ui.tap('intro', 'ok');
			await run.settle();
		};
		lessons.start();
		await run.settle();
		await tapBooster(run, lessons, 'hint');
		lessons.hintFound(move);
		await run.settle();
		lessons.tapped(move.from);
		await run.settle();
		lessons.tapped(move.to);
		await card('hint');
		lessons.onRedTurn(true);
		// The Hint's arrow is Hint's alone: Scan and Undo go straight from the tap to their cards.
		for (const id of ['scan', 'undo'] as const) {
			await run.settle();
			expect(run.ui.open('tutorial')?.host.step?.holes()).toEqual([BOARD.button(id)]);
			await tapBooster(run, lessons, id);
			await card(id);
		}
	});
});
