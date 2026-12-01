import { defineGame, type LevelRound } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import { expect, it } from 'vitest';
import { GAME_SLUG, type Level, levelById } from '../config';
import { t } from '../i18n';
import { chooseMoveSync } from '../logic/bot';
import { playMove, type RoundState, revive, startRound, verdict } from '../logic/round-state';
import { legalMoves, parseMoveKey } from '../logic/xiangqi';
import { reportVerdict } from './round-report';

const LEVEL_1 = levelById(1) as Level;

async function boot() {
	const run = await runGame(
		defineGame({ gameSlug: GAME_SLUG, strings: t, ui: fakeUi(), start: () => null }),
	);
	const round: LevelRound = run.ctx.begin({ level: 1, play: () => undefined });
	return { run, round };
}

/** The bot's reply, or a red move by a piece other than the chariot, which leaves the goal unmet. */
function waste(state: RoundState): RoundState {
	const { position, history } = state;
	if (position.turn === 'black') {
		return playMove(state, chooseMoveSync(LEVEL_1, position, history, { seed: 1 }));
	}
	const chariot = parseMoveKey(LEVEL_1.solution[0] as string).from;
	const move = legalMoves(position).find((m) => m.from !== chariot);
	return playMove(state, move as NonNullable<typeof move>);
}

function runOutOfMoves(state: RoundState): RoundState {
	let next = state;
	while (!verdict(next)) next = waste(next);
	return next;
}

it('wins level 1 in one move with 3 stars, and shows the result', async () => {
	const { run, round } = await boot();
	const won = playMove(startRound(LEVEL_1), parseMoveKey(LEVEL_1.solution[0] as string));
	expect(reportVerdict(round, won, () => undefined)).toBe(true);
	expect(run.ui.open('result')?.host.outcome).toBe('cleared');
	expect(run.ctx.progress.stars(1)).toBe(3);
});

it('fails out of moves, offers one revive of 2 moves, then fails for good', async () => {
	const { run, round } = await boot();
	let state = runOutOfMoves(startRound(LEVEL_1));
	expect(verdict(state)).toBe('outOfMoves');

	reportVerdict(round, state, () => {
		state = revive(state);
	});
	expect(run.ui.open('reward')?.host.label).toBe('+2 Moves');
	run.ui.tap('reward', 'take');
	await run.settle();
	expect(state.movesLeft).toBe(2);
	expect(run.ui.open('result')).toBeUndefined();

	state = runOutOfMoves(state);
	expect(verdict(state)).toBe('outOfMoves');
	reportVerdict(round, state, () => undefined);
	expect(run.ui.open('reward')).toBeUndefined();
	expect(run.ui.open('result')?.host.outcome).toBe('failed');
});

it('goes on with no report while the goal is unmet and moves remain', async () => {
	const { run, round } = await boot();
	expect(reportVerdict(round, startRound(LEVEL_1), () => undefined)).toBe(false);
	expect(run.ui.open('result')).toBeUndefined();
});
