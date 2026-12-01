import { describe, expect, it } from 'vitest';
import {
	applyMove,
	fileOf,
	type Kind,
	legalMoves,
	moveKey,
	type Position,
	parseFen,
	parseMoveKey,
	rankOf,
} from '../../logic/xiangqi';
import type { Level } from '../level-types';
import { endlessLevels, levelById, sagaLevels } from './index';

const all = [...sagaLevels, ...endlessLevels];
const saga = (from: number, to: number): Level[] => sagaLevels.slice(from - 1, to);
const puzzles = (from: number, to: number): Level[] =>
	saga(from, to).filter((l) => l.kind === 'puzzle');

function redMovers(level: Level): Kind[] {
	const kinds: Kind[] = [];
	let pos: Position = parseFen(level.fen);
	for (const key of level.solution) {
		const move = parseMoveKey(key);
		const piece = pos.board[move.from];
		if (piece?.side === 'red') kinds.push(piece.kind);
		pos = applyMove(pos, move).position;
	}
	return kinds;
}

describe('level bank', () => {
	it('numbers the saga 1..60 and continues the endless bank from 61, so level ids map to slots', () => {
		expect(sagaLevels.map((l) => l.id)).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
		expect(endlessLevels.length).toBeGreaterThanOrEqual(200);
		expect(endlessLevels.map((l) => l.id)).toEqual(endlessLevels.map((_, i) => 61 + i));
		for (const level of all) expect(levelById(level.id)).toBe(level);
		expect(levelById(0)).toBeUndefined();
		expect(levelById(61 + endlessLevels.length)).toBeUndefined();
	});

	it('never repeats a position', () => {
		expect(new Set(all.map((l) => l.fen)).size).toBe(all.length);
	});

	it('replays every solution legally from its start, red first, ending on red', () => {
		for (const level of all) {
			let pos: Position = parseFen(level.fen);
			expect(pos.turn, `level ${level.id}`).toBe('red');
			for (const key of level.solution) {
				expect(legalMoves(pos).map(moveKey), `level ${level.id} ${key}`).toContain(key);
				pos = applyMove(pos, parseMoveKey(key)).position;
			}
			expect(level.solution.length, `level ${level.id}`).toBe(2 * level.minMoves - 1);
		}
	});

	it('gives beginners two spare moves to 30, then one; fight bosses three', () => {
		for (const level of all) {
			const slack = level.id <= 30 ? 2 : level.kind === 'boss' ? 3 : 1;
			expect(level.moveLimit, `level ${level.id}`).toBe(level.minMoves + slack);
		}
	});

	it('closes each block of ten with a boss: chase down every piece to 30, then a real mate', () => {
		const bosses = sagaLevels
			.filter((l) => l.kind === 'boss')
			.map((l) => [l.id, l.goal.type, l.bot]);
		expect(bosses).toEqual([
			[10, 'captureAll', 'flee'],
			[20, 'captureAll', 'flee'],
			[30, 'captureAll', 'flee'],
			[40, 'mate', 'fight'],
			[50, 'mate', 'fight'],
			[60, 'mate', 'fight'],
		]);
		for (const level of all.filter((l) => l.kind === 'puzzle')) expect(level.bot).toBe('line');
	});

	it('lights a small corner only on the first three levels, each a one-move chariot capture', () => {
		for (const level of sagaLevels) expect(!!level.focus, `level ${level.id}`).toBe(level.id <= 3);
		for (const level of saga(1, 3)) {
			const { files, ranks } = level.focus ?? { files: [0, 0], ranks: [0, 0] };
			const lit = (sq: number) =>
				fileOf(sq) >= files[0] &&
				fileOf(sq) <= files[1] &&
				rankOf(sq) >= ranks[0] &&
				rankOf(sq) <= ranks[1];
			const move = parseMoveKey(level.solution[0] ?? '');
			expect(level.minMoves).toBe(1);
			expect(level.goal.type).toBe('capture');
			expect(lit(move.from) && lit(move.to), `level ${level.id}`).toBe(true);
		}
	});

	it('teaches one piece per block: only that piece moves for red', () => {
		const blocks: [number, number, Kind][] = [
			[1, 9, 'chariot'],
			[11, 19, 'cannon'],
			[21, 29, 'horse'],
			[31, 32, 'soldier'],
			[33, 33, 'elephant'],
			[34, 34, 'advisor'],
			[35, 35, 'general'],
		];
		for (const [from, to, kind] of blocks) {
			for (const level of puzzles(from, to)) {
				expect(new Set(redMovers(level)), `level ${level.id}`).toEqual(new Set([kind]));
				expect(['capture', 'reach'], `level ${level.id}`).toContain(level.goal.type);
			}
		}
	});

	// The general's own rule: a piece alone between the generals cannot leave their file.
	it('level 36 pins its target with the flying-general rule', () => {
		const level = levelById(36) as Level;
		const pos = parseFen(level.fen);
		const target = level.goal.type === 'capture' ? level.goal.square : -1;
		const onFile = pos.board.flatMap((p, sq) => (p && fileOf(sq) === fileOf(target) ? [sq] : []));
		expect(onFile.map((sq) => pos.board[sq]?.kind)).toEqual([
			'general',
			expect.anything(),
			'general',
		]);
		expect(onFile[1]).toBe(target);
		const flees = legalMoves({ ...pos, turn: 'black' }, target).some(
			(m) => fileOf(m.to) !== fileOf(target),
		);
		expect(flees).toBe(false);
	});

	it('sets teach on the first level of each new piece and nowhere else', () => {
		const taught = sagaLevels.filter((l) => l.teach).map((l) => [l.id, l.teach]);
		expect(taught).toEqual([
			[1, 'chariot'],
			[11, 'cannon'],
			[21, 'horse'],
			[31, 'soldier'],
			[33, 'elephant'],
			[34, 'advisor'],
			[35, 'general'],
		]);
		expect(endlessLevels.some((l) => l.teach || l.focus)).toBe(false);
	});

	it('asks for a check on 37–39, mate in 1 on 41–49 and mate in 2–3 on 51–59', () => {
		for (const level of puzzles(37, 39)) expect(level.goal.type).toBe('check');
		for (const level of puzzles(41, 49))
			expect([level.goal.type, level.minMoves]).toEqual(['mate', 1]);
		for (const level of puzzles(51, 59)) {
			expect(level.goal.type).toBe('mate');
			expect(level.minMoves).toBeGreaterThanOrEqual(2);
			expect(level.minMoves).toBeLessThanOrEqual(3);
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
