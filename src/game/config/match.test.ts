import { describe, expect, it } from 'vitest';
import { legalMoves, parseFen, START_FEN } from '../logic/xiangqi';
import { CHAPTERS, chapterOn } from './chapters';
import type { Level } from './level-types';
import { endgameLevels, levelById, sagaLevels } from './levels';
import {
	boardSceneOf,
	isPickerGame,
	MATCH_LEVELS,
	MATCH_OPENS_AFTER,
	matchLevel,
	matchOf,
	matchOpen,
	matchRung,
	PICKER_RUNGS,
	PLAYOUT_FROM,
	REPEAT_FROM,
	repeatRules,
	TOP_RUNG,
	versusBot,
} from './match';
import type { Odds } from './playout';

describe('"Play the bot" gate', () => {
	// A full game needs check, mate and "no legal move loses": the gate follows the chapter that teaches the last of
	// them, wherever a curriculum puts its levels.
	it('opens one level after the boss of the mate-in-1 chapter, not before', () => {
		const boss = chapterOn('mate1').last;
		expect(matchOpen(boss)).toBe(false);
		expect(matchOpen(boss + 1)).toBe(true);
	});

	it('comes after the chapters that teach check and mate in 1', () => {
		const order = CHAPTERS.map((c) => c.topic);
		expect(order.indexOf(MATCH_OPENS_AFTER)).toBeGreaterThan(order.indexOf('check'));
	});
});

describe('a full game', () => {
	it.each(MATCH_LEVELS)('at level %i starts from the full board, red to move', (d) => {
		const level = matchLevel(d);
		const position = parseFen(level.fen);
		expect(position.turn).toBe('red');
		expect(position.board.filter((p) => p !== null)).toHaveLength(32);
		expect(legalMoves(position).length).toBeGreaterThan(0);
		expect(matchRung(level)).toBe(PICKER_RUNGS[d]);
		expect(versusBot(level)).toBe(PICKER_RUNGS[d]);
	});

	// A harder picker level must play a stronger bot, and Master the Hint's engine, the strongest there is.
	it('plays the five picker levels on five rising rungs, Master on the top one', () => {
		const rungs = MATCH_LEVELS.map((d) => PICKER_RUNGS[d]);
		expect(rungs).toEqual([...rungs].sort((a, b) => a - b));
		expect(new Set(rungs).size).toBe(MATCH_LEVELS.length);
		expect(PICKER_RUNGS[5]).toBe(TOP_RUNG);
	});

	it('is not an endgame, and an endgame is not a full game', () => {
		const endgame = endgameLevels[0];
		expect(endgame && matchRung(endgame)).toBeNull();
		expect(endgame && versusBot(endgame)).toBe(endgame?.bot);
	});

	it('plays in the palace whatever its level', () => {
		expect(new Set(MATCH_LEVELS.map((d) => boardSceneOf(matchLevel(d)).topic))).toEqual(
			new Set(['general']),
		);
	});

	// A saga full game is a level of its chapter: its painting behind it, its Progress and fail streak in the saga.
	it("of the saga plays in its chapter, not as the picker's game", () => {
		const level = sagaLevels.find((l) => l.kind === 'match') as Level;
		expect(boardSceneOf(level).topic).toBe('game');
		expect(isPickerGame(level)).toBe(false);
		expect(MATCH_LEVELS.every((d) => isPickerGame(matchLevel(d)))).toBe(true);
	});
});

// "Taught before met": the repeat rules' card is the one new thing of the second play-out, so the first plays without
// them. The endless endgames keep the rules their bank was proven under.
const at = (id: number) => levelById(id) as Level;

describe('the repeat rules', () => {
	it('hold on every full game and on the saga endgames from the one after the first', () => {
		expect(repeatRules(at(PLAYOUT_FROM))).toBe(false);
		expect(repeatRules(at(REPEAT_FROM))).toBe(true);
		expect(at(REPEAT_FROM).kind).toBe('endgame');
		expect(sagaLevels.filter((l) => l.kind === 'match').every(repeatRules)).toBe(true);
		expect(repeatRules(matchLevel(1))).toBe(true);
	});

	it('hold on no puzzle and no endless endgame', () => {
		expect(sagaLevels.filter((l) => l.id < PLAYOUT_FROM).some(repeatRules)).toBe(false);
		expect(endgameLevels.some(repeatRules)).toBe(false);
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
