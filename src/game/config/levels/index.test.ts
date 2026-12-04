import { describe, expect, it } from 'vitest';
import {
	applyMove,
	legalMoves,
	moveKey,
	type Position,
	parseFen,
	parseMoveKey,
} from '../../logic/xiangqi';
import { SAGA_SIZE } from '../chapters';
import { endlessLevels, levelById, sagaLevels } from './index';

const all = [...sagaLevels, ...endlessLevels];
/** The levels a generator made, each from a position of its own; the full games of A whole game share the start. */
const generated = all.filter((l) => l.kind !== 'match');
/** The levels with a stored line: a round played out against the bot has none. */
const lined = all.filter((l) => l.kind === 'puzzle' || l.kind === 'boss');

describe('level bank', () => {
	it('numbers the saga 1..142 and continues the endless bank from 143, so level ids map to slots', () => {
		expect(SAGA_SIZE).toBe(142);
		expect(sagaLevels.map((l) => l.id)).toEqual(Array.from({ length: 142 }, (_, i) => i + 1));
		expect(endlessLevels.length).toBeGreaterThanOrEqual(200);
		expect(endlessLevels.map((l) => l.id)).toEqual(endlessLevels.map((_, i) => 143 + i));
		for (const level of all) expect(levelById(level.id)).toBe(level);
		expect(levelById(0)).toBeUndefined();
		expect(levelById(143 + endlessLevels.length)).toBeUndefined();
	});

	it('never repeats a generated position', () => {
		expect(new Set(generated.map((l) => l.fen)).size).toBe(generated.length);
	});

	it('replays every solution legally from its start, red first, ending on red', () => {
		for (const level of lined) {
			let pos: Position = parseFen(level.fen);
			expect(pos.turn, `level ${level.id}`).toBe('red');
			for (const key of level.solution) {
				expect(legalMoves(pos).map(moveKey), `level ${level.id} ${key}`).toContain(key);
				pos = applyMove(pos, parseMoveKey(key)).position;
			}
			expect(level.solution.length, `level ${level.id}`).toBe(2 * level.minMoves - 1);
		}
	});

	it('makes the endless bank mates in 2 to 4 that never get shorter as the player goes on', () => {
		const moves = endlessLevels.map((l) => l.minMoves);
		for (const level of endlessLevels)
			expect([level.kind, level.goal.type]).toEqual(['puzzle', 'mate']);
		expect(Math.min(...moves)).toBe(2);
		expect(Math.max(...moves)).toBe(4);
		expect(moves).toEqual([...moves].sort((a, b) => a - b));
	});

	it('stays under 500 KB, so the bank costs the phone install little', () => {
		expect(JSON.stringify(all).length).toBeLessThan(500_000);
	});
});
