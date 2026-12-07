import { defineGame } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import { describe, expect, it } from 'vitest';
import {
	BOOSTER_ROW_FROM_LEVEL,
	chapterOn,
	GAME_SLUG,
	type Level,
	learnLevelOf,
	levelById,
	SAGA_SIZE,
} from '../../config';
import { t } from '../../i18n';
import { playMove, type RoundState, startRound } from '../../logic/round-state';
import { parseFen, parseMoveKey } from '../../logic/xiangqi';
import { boosters, profile } from '../../persistence';
import { armIdleHint, freeHintState, RoundRecord, streakOf, tapFreeHint } from './round-assists';

const game = defineGame({
	gameSlug: GAME_SLUG,
	strings: t,
	ui: fakeUi(),
	start: () => null,
	save: profile,
	boosters,
});
const level = (id: number): Level => levelById(id) as Level;
const HINT_AT = boosters.items.hint.unlockAt as number;
const UNDO_AT = boosters.items.undo.unlockAt as number;
const SCAN_AT = boosters.items.scan.unlockAt as number;

function won(id: number, stars: 2 | 3): RoundState {
	const state = level(id).solution.reduce(
		(round, key) => playMove(round, parseMoveKey(key)),
		startRound(level(id)),
	);
	return stars === 3 ? state : { ...state, redMoves: state.redMoves + 1 };
}

const fail = (record: RoundRecord): void => record.ended(outOfMoves(5));

function outOfMoves(id: number): RoundState {
	const state = startRound(level(id));
	return { ...state, movesLeft: 0, position: { ...state.position, turn: 'black' } };
}

async function boot(storage?: Record<string, string>) {
	const run = await runGame(game, storage ? { storage } : {});
	const begin = (id: number) => run.ctx.begin({ level: id, play: () => undefined });
	return { run, begin };
}

describe('boosters', () => {
	it('unlock only on levels that show the booster row, so no lesson needs a hidden button', () => {
		for (const { unlockAt } of Object.values(boosters.items)) {
			expect(unlockAt).toBeGreaterThanOrEqual(BOOSTER_ROW_FROM_LEVEL);
		}
	});

	it('unlock each booster on its own level, each with 3 free', async () => {
		const { run, begin } = await boot();
		const state = (id: string) => run.ctx.boosters.state(id);
		begin(1);
		expect(state('hint')).toEqual({ kind: 'locked', level: HINT_AT });
		begin(HINT_AT);
		expect(state('hint')).toEqual({ kind: 'owned', count: 3 });
		expect(state('undo')).toEqual({ kind: 'locked', level: UNDO_AT });
		begin(UNDO_AT);
		expect(state('undo')).toEqual({ kind: 'owned', count: 3 });
		expect(state('scan')).toEqual({ kind: 'locked', level: SCAN_AT });
		begin(SCAN_AT);
		expect(state('scan')).toEqual({ kind: 'owned', count: 3 });
	});

	it('give a Hint for the first 3-star clear of a level only', async () => {
		const { run, begin } = await boot();
		const win = (id: number, stars: 2 | 3) => {
			begin(id);
			const record = new RoundRecord(run.ctx, level(id));
			record.ended(won(id, stars));
		};
		win(HINT_AT, 3);
		expect(run.ctx.boosters.state('hint')).toEqual({ kind: 'owned', count: 4 });
		run.ctx.begin({ level: HINT_AT, play: () => undefined }).win({ stars: 3 });
		win(HINT_AT, 3);
		win(UNDO_AT, 2);
		expect(run.ctx.boosters.state('hint')).toEqual({ kind: 'owned', count: 4 });
	});

	it('let a shake give 1 Hint once none is left', async () => {
		const { run, begin } = await boot();
		begin(HINT_AT);
		for (let i = 0; i < 3; i++) await run.ctx.boosters.tap('hint', () => undefined);
		expect(run.ctx.boosters.state('hint').kind).toBe('shake');
		const used: number[] = [];
		const tapped = run.ctx.boosters.tap('hint', () => void used.push(1));
		await run.settle();
		expect(run.ui.open('reward')?.host.label).toBe('+1 Hint');
		run.ui.tap('reward', 'take');
		expect(await tapped).toBe('used');
		expect(used).toEqual([1]);
	});
	// The tip says the Hint is free: a gate or a price on its tap breaks that word, and a refund of a paid tap would
	// leave the player a Hint for nothing.
	it("runs a stuck level's free Hint with no gate and no wallet change, empty or full", async () => {
		const { run, begin } = await boot();
		begin(chapterOn('game').first);
		let used = 0;
		const tap = () =>
			tapFreeHint(
				run.ctx,
				() => true,
				() => void used++,
			);
		expect(freeHintState(run.ctx)).toEqual({ kind: 'shake' });
		expect(tap()).toBe('used');
		expect(run.ctx.boosters.state('hint')).toEqual({ kind: 'owned', count: 3 });
		for (let i = 0; i < 3; i++) await run.ctx.boosters.tap('hint', () => undefined);
		const empty = run.ctx.boosters.state('hint');
		expect(tap()).toBe('used');
		await run.settle();
		expect(run.ui.open('reward')).toBeUndefined();
		expect(run.ctx.boosters.state('hint')).toEqual(empty);
		expect(used).toBe(2);
	});

	it("refuses a stuck level's free Hint while nothing is there to hint, as the kit's tap would", async () => {
		const { run, begin } = await boot();
		begin(chapterOn('game').first);
		expect(
			tapFreeHint(
				run.ctx,
				() => false,
				() => undefined,
			),
		).toBe('no-target');
	});
});

describe('the fail streak', () => {
	it('counts one fail per round, takes it back on a revive, survives a restart and resets on a win', async () => {
		const first = await boot();
		for (let i = 0; i < 2; i++) {
			const record = new RoundRecord(first.run.ctx, level(5));
			fail(record);
			fail(record);
		}
		const revived = new RoundRecord(first.run.ctx, level(5));
		fail(revived);
		revived.revived();
		expect(streakOf(first.run.ctx, level(5))).toBe(2);

		const again = await boot(first.run.ports.stored());
		expect(streakOf(again.run.ctx, level(5))).toBe(2);
		expect(streakOf(again.run.ctx, level(6))).toBe(0);
		new RoundRecord(again.run.ctx, level(5)).ended(won(5, 2));
		expect(streakOf(again.run.ctx, level(5))).toBe(0);
	});

	// The stuck rule eases a play-out by its streak: an endless full game must count its fails as a saga one does.
	it('counts the fails of a saga full game and of an endless one', async () => {
		const { run } = await boot();
		for (const full of [level(chapterOn('game').last), levelById(SAGA_SIZE + 1) as Level]) {
			const mated = { ...startRound(full), position: parseFen('3k5/9/9/9/9/9/9/9/r8/r3K4 w') };
			new RoundRecord(run.ctx, full).ended(mated);
			expect(streakOf(run.ctx, full)).toBe(1);
		}
	});
});

describe('the idle hint', () => {
	it('shows after 8 s with no input on an early level, and never once the Elephant chapter starts', async () => {
		const { run, begin } = await boot();
		const shown: number[] = [];
		const show = (id: number) => () => void shown.push(id);
		const early = armIdleHint(begin(5), level(5), show(5), () => undefined);
		run.advance(7_000);
		early?.input();
		run.advance(7_000);
		expect(shown).toEqual([]);
		run.advance(1_000);
		expect(shown).toEqual([5]);

		const late = learnLevelOf('elephant.move');
		expect(armIdleHint(begin(late), level(late), show(late), () => undefined)).toBeNull();
		run.advance(30_000);
		expect(shown).toEqual([5]);
	});
});

describe('the restart key', () => {
	it('starts the level again as a quit: no fail in the streak, no star, the boosters as they were', async () => {
		const { run, begin } = await boot();
		begin(5);
		const hints = run.ctx.boosters.state('hint');
		// The board scene's restart: `scene.restart` draws the level again, and its `create` calls `begin`.
		begin(5);
		expect(streakOf(run.ctx, level(5))).toBe(0);
		expect(run.ctx.progress.stars(5)).toBe(0);
		expect(run.ui.open('result')).toBeUndefined();
		expect(run.ctx.boosters.state('hint')).toEqual(hints);
	});
});
