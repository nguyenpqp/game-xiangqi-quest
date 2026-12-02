import { describe, expect, it } from 'vitest';
import { legalMoves, parseFen } from '../logic/xiangqi';
import { CHAPTERS, chapterOn } from './chapters';
import { endgameLevels } from './levels';
import {
	boardSceneOf,
	MATCH_LEVELS,
	MATCH_OPENS_AFTER,
	matchLevel,
	matchOpen,
	matchStrength,
	versusBot,
} from './match';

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
		expect(matchStrength(level)).toBe(d);
		expect(versusBot(level)).toBe(d);
	});

	it('is not an endgame, and an endgame is not a full game', () => {
		const endgame = endgameLevels[0];
		expect(endgame && matchStrength(endgame)).toBeNull();
		expect(endgame && versusBot(endgame)).toBe(endgame?.bot);
	});

	it('plays in the palace whatever its level', () => {
		expect(new Set(MATCH_LEVELS.map((d) => boardSceneOf(matchLevel(d)).topic))).toEqual(
			new Set(['general']),
		);
	});
});
