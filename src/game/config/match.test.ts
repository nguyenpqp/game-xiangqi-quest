import { describe, expect, it } from 'vitest';
import { legalMoves, parseFen, START_FEN } from '../logic/xiangqi';
import { sceneOf } from './chapter-scenes';
import { SAGA_SIZE } from './chapters';
import type { Level } from './level-types';
import { levelById, sagaLevels } from './levels';
import {
	endlessRung,
	matchOf,
	matchRung,
	PLAYOUT_FROM,
	REPEAT_FROM,
	repeatRules,
	TOP_RUNG,
	versusBot,
} from './match';
import type { Odds } from './playout';

describe('an endless full game', () => {
	const first = levelById(SAGA_SIZE + 1) as Level;

	it('starts from the full board, red to move, at its rung', () => {
		const position = parseFen(first.fen);
		expect(position.turn).toBe('red');
		expect(position.board.filter((p) => p !== null)).toHaveLength(32);
		expect(legalMoves(position).length).toBeGreaterThan(0);
		expect(matchRung(first)).toBe(endlessRung(first.id));
		expect(versusBot(first)).toBe(endlessRung(first.id));
	});

	// Endless picks up where the saga's boss left off: the same bot, then one step up per 3 levels, never past the top.
	it('starts on the saga boss`s rung and never falls or passes the top as the ids climb', () => {
		expect(endlessRung(SAGA_SIZE + 1)).toBe(versusBot(sagaLevels.at(-1) as Level));
		const rungs = Array.from({ length: 60 }, (_, i) => endlessRung(SAGA_SIZE + 1 + i));
		expect(rungs).toEqual([...rungs].sort((a, b) => a - b));
		expect(Math.max(...rungs)).toBe(TOP_RUNG);
	});

	it('is not an endgame, and an endgame is not a full game', () => {
		const endgame = levelById(PLAYOUT_FROM) as Level;
		expect(matchRung(endgame)).toBeNull();
		expect(versusBot(endgame)).toBe(endgame.bot);
	});

	// A saga full game is a level of its chapter: its painting behind it.
	it('of the saga plays in its chapter', () => {
		const level = sagaLevels.find((l) => l.kind === 'match') as Level;
		expect(sceneOf(level.id).topic).toBe('game');
	});
});

// "Taught before met": the repeat rules' card is the one new thing of the second play-out, so the first plays without
// them.
const at = (id: number) => levelById(id) as Level;

describe('the repeat rules', () => {
	it('hold on every full game and on the saga endgames from the one after the first', () => {
		expect(repeatRules(at(PLAYOUT_FROM))).toBe(false);
		expect(repeatRules(at(REPEAT_FROM))).toBe(true);
		expect(at(REPEAT_FROM).kind).toBe('endgame');
		expect(sagaLevels.filter((l) => l.kind === 'match').every(repeatRules)).toBe(true);
		expect(repeatRules(at(SAGA_SIZE + 1))).toBe(true);
	});

	it('hold on no puzzle', () => {
		expect(sagaLevels.filter((l) => l.id < PLAYOUT_FROM).some(repeatRules)).toBe(false);
	});
});

/** Black's pieces of each kind on a level's board. */
function blackCount(fen: string): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const p of parseFen(fen).board)
		if (p?.side === 'black') counts[p.kind] = (counts[p.kind] ?? 0) + 1;
	return counts;
}

describe('a full game with odds', () => {
	const full = blackCount(START_FEN);

	// "Lacks one Chariot" and "no Chariot" are two games: each entry gives exactly one piece.
	it.each<[string, Odds]>([
		['no Chariot, Cannon or Horse', ['chariot', 'chariot', 'cannon', 'cannon', 'horse', 'horse']],
		['one Chariot less', ['chariot']],
		['no Chariot', ['chariot', 'chariot']],
	])('%s takes exactly those black pieces off, and red starts as in a full game', (_, odds) => {
		const level = matchOf(140, { rung: 1, odds });
		const counts = blackCount(level.fen);
		for (const kind of Object.keys(full)) {
			const given = odds.filter((k) => k === kind).length;
			expect(counts[kind] ?? 0).toBe((full[kind] as number) - given);
		}
		const start = parseFen(START_FEN);
		const position = parseFen(level.fen);
		expect(position.turn).toBe('red');
		const red = (board: typeof start.board) => board.map((p) => (p?.side === 'red' ? p : null));
		expect(red(position.board)).toEqual(red(start.board));
		expect(legalMoves(position).length).toBeGreaterThan(0);
		expect(level).toMatchObject({ id: 140, kind: 'match', bot: 1, goal: { type: 'mate' } });
	});

	it('with no odds is the start position', () => {
		expect(matchOf(141, { rung: 2 }).fen).toBe(START_FEN);
	});

	it('cannot give a piece black does not have', () => {
		expect(() => matchOf(1, { rung: 1, odds: ['chariot', 'chariot', 'chariot'] })).toThrow(
			'Black has no chariot left to give as odds',
		);
	});
});
