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
import { levelById, sagaLevels } from './index';

/** The levels a generator made, each from a position of its own; the full games of A whole game share the start. */
const generated = sagaLevels.filter((l) => l.kind !== 'match');
/** The levels with a stored line: a round played out against the bot has none. */
const lined = sagaLevels.filter((l) => l.kind === 'puzzle' || l.kind === 'boss');

describe('level bank', () => {
	it('numbers the saga 1..142 and serves every id past it as an endless full game', () => {
		expect(SAGA_SIZE).toBe(142);
		expect(sagaLevels.map((l) => l.id)).toEqual(Array.from({ length: 142 }, (_, i) => i + 1));
		for (const level of sagaLevels) expect(levelById(level.id)).toBe(level);
		expect(levelById(0)).toBeUndefined();
		expect(levelById(1.5)).toBeUndefined();
		expect(levelById(143)).toMatchObject({ id: 143, kind: 'match' });
		expect(levelById(10_000)).toMatchObject({ id: 10_000, kind: 'match' });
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

	it('stays under 500 KB, so the bank costs the phone install little', () => {
		expect(JSON.stringify(sagaLevels).length).toBeLessThan(500_000);
	});
});
