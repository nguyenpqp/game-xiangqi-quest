import { defineGame, type LevelRound } from '@zp/nibble';
import { fakeUi, runGame } from '@zp/nibble/testing';
import { expect, it } from 'vitest';
import { GAME_SLUG, type Level, levelById, PLAYOUT_FROM } from '../config';
import { t } from '../i18n';
import { chooseMoveSync } from '../logic/bot';
import {
	playMove,
	type RoundState,
	revive,
	startRound,
	stuck,
	verdict,
} from '../logic/round-state';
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

function waste(state: RoundState): RoundState {
	const { position, history } = state;
	if (position.turn === 'black') {
		return playMove(state, chooseMoveSync(LEVEL_1, position, history, { seed: 1 }));
	}
	const move = legalMoves(position).find((m) => verdict(playMove(state, m)) !== 'won');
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
	expect(run.ui.open('result')?.host.notes).toEqual(['Out of moves!']);
});

it('goes on with no report while the goal is unmet and moves remain', async () => {
	const { run, round } = await boot();
	expect(reportVerdict(round, startRound(LEVEL_1), () => undefined)).toBe(false);
	expect(run.ui.open('result')).toBeUndefined();
});

/** The result after red plays `key` from `fen`, a mate level. */
const resultAfter = async (fen: string, key: string) => {
	const { run, round } = await boot();
	const state = playMove(
		startRound({ ...LEVEL_1, fen, goal: { type: 'mate' } }),
		parseMoveKey(key),
	);
	reportVerdict(round, state, () => undefined);
	return run.ui.open('result')?.host;
};

/** The result notes when red, to move in `fen`, has no legal move. */
const notesWhenStuck = async (fen: string) => {
	const { run, round } = await boot();
	const state = startRound({ ...LEVEL_1, fen, goal: { type: 'mate' } });
	expect(verdict(state)).toBe('mated');
	reportVerdict(round, state, () => undefined);
	return run.ui.open('result')?.host.notes;
};

// A beginner expects a draw when a side has no legal move; in Xiangqi that side loses, so the result says why.
it('names the rule when a round ends with a side out of legal moves, in check or not', async () => {
	const stalemated = await resultAfter('3k5/9/R8/9/9/9/9/9/9/4K4 w - - 0 1', 'a7a8');
	expect(stalemated?.outcome).toBe('cleared');
	expect(stalemated?.notes).toEqual([t('round.stalemateWin')]);

	expect(await notesWhenStuck('4k4/9/9/9/9/9/9/9/r8/r2K5 w - - 0 1')).toEqual([
		t('round.matedLoss'),
	]);
	expect(await notesWhenStuck('4k4/9/9/9/9/9/9/9/r8/3K5 w - - 0 1')).toEqual([
		t('round.stalemateLoss'),
	]);
});

it('fails a round where black is held, with the note that says why', async () => {
	const { run, round } = await boot();
	const held = playMove(
		startRound({ ...(levelById(4) as Level), fen: '4k4/9/9/2p6/9/9/9/9/R4R3/3K5 w - - 0 1' }),
		parseMoveKey('a1a8'),
	);
	reportVerdict(round, held, () => undefined);
	expect(run.ui.open('result')?.host.outcome).toBe('failed');
	expect(run.ui.open('result')?.host.notes).toEqual([t('round.held')]);
});

// The player won by the capture; a note that the bot ran out of moves would credit the wrong thing.
it('adds no stuck note to a capture win that also leaves black no legal move (level 23)', async () => {
	const { run, round } = await boot();
	const level = levelById(23) as Level;
	const state = level.solution.reduce(
		(s, key) => playMove(s, parseMoveKey(key)),
		startRound(level),
	);
	expect(stuck(state)).toBe('stalemate');
	reportVerdict(round, state, () => undefined);
	expect(run.ui.open('result')?.host.outcome).toBe('cleared');
	expect(run.ui.open('result')?.host.notes).toEqual([]);
});

// An endgame has no draw: the move limit ends it, and the note tells a beginner that only mate in time wins.
it('tells an endgame player out of moves that the bot held out', async () => {
	const { run, round } = await boot();
	const level = levelById(PLAYOUT_FROM) as Level;
	const start = startRound(level);
	const quiet = legalMoves(start.position).find((m) => verdict(playMove(start, m)) === null);
	const state = { ...playMove(start, quiet as NonNullable<typeof quiet>), movesLeft: 0 };
	reportVerdict(round, state, () => undefined);
	run.ui.tap('reward', 'skip');
	await run.settle();
	expect(run.ui.open('result')?.host.notes).toEqual([t('assist.endgameOutOfMoves')]);
});
