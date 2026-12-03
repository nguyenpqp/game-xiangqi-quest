import { defineGame } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import { describe, expect, it } from 'vitest';
import { GAME_SLUG } from '../../config';
import { t } from '../../i18n';
import { boosters, profile } from '../../persistence';
import { BOOSTER_IDS, boosterCard, unlockedBoosters } from './booster-info';

const HINT_AT = boosters.items.hint.unlockAt as number;
const UNDO_AT = boosters.items.undo.unlockAt as number;
const SCAN_AT = boosters.items.scan.unlockAt as number;

const game = defineGame({
	gameSlug: GAME_SLUG,
	strings: t,
	ui: fakeUi(),
	start: () => null,
	save: profile,
	boosters,
});

describe('booster info card', () => {
	it('tells a beginner what each booster does, pauses the round, and costs nothing', async () => {
		const run = await runGame(game);
		run.ctx.begin({ level: SCAN_AT, play: () => undefined });
		for (const id of BOOSTER_IDS) {
			const before = run.ctx.boosters.state(id);
			const shown = run.ctx.introduce(boosterCard(id, before));
			await run.settle();
			const card = run.ui.open('intro')?.host;
			expect(card?.title).toBe(t(`booster.${id}.name`));
			expect(card?.text).toBe(t(`booster.${id}.info`));
			expect(run.ctx.paused).toBe(true);
			run.ui.tap('intro', 'ok');
			await shown;
			expect(run.ctx.paused).toBe(false);
			expect(run.ctx.boosters.state(id)).toEqual(before);
		}
	});

	it('opens again on every ask, not once like an Intro card', async () => {
		const run = await runGame(game);
		run.ctx.begin({ level: 2, play: () => undefined });
		for (let i = 0; i < 2; i++) {
			const shown = run.ctx.introduce(boosterCard('hint', run.ctx.boosters.state('hint')));
			await run.settle();
			expect(run.ui.open('intro')?.host.title).toBe(t('booster.hint.name'));
			run.ui.tap('intro', 'ok');
			await shown;
		}
	});

	it('names the level that unlocks a locked booster', async () => {
		const run = await runGame(game);
		run.ctx.begin({ level: 4, play: () => undefined });
		const shown = run.ctx.introduce(boosterCard('scan', run.ctx.boosters.state('scan')));
		await run.settle();
		const text = run.ui.open('intro')?.host.text;
		expect(text).toContain(t('booster.scan.info'));
		expect(text).toContain(String(SCAN_AT));
		run.ui.tap('intro', 'ok');
		await shown;
	});
});

it('draws a booster only from its unlock level, so a new player never sees a button they cannot use', () => {
	expect(unlockedBoosters(HINT_AT - 1)).toEqual([]);
	expect(unlockedBoosters(HINT_AT)).toEqual(['hint']);
	expect(unlockedBoosters(UNDO_AT)).toEqual(['hint', 'undo']);
	expect(unlockedBoosters(SCAN_AT - 1)).toEqual(['hint', 'undo']);
	expect(unlockedBoosters(SCAN_AT)).toEqual(['hint', 'undo', 'scan']);
});
