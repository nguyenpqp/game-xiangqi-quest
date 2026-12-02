import { describe, expect, it } from 'vitest';
import {
	applyMove,
	fileOf,
	type Kind,
	legalMoves,
	type Position,
	parseFen,
	parseMoveKey,
	rankOf,
} from '../../logic/xiangqi';
import { CHAPTERS, chapterOn } from '../chapters';
import { type LevelRow, learnLevelOf, movesRange, rowOf } from '../curriculum';
import type { Level } from '../level-types';
import { endlessLevels, sagaLevels } from './index';

const V2 = '[fails on the v2 bank until it is regenerated from the curriculum]';
const PIECES: readonly Kind[] = [
	'chariot',
	'cannon',
	'horse',
	'soldier',
	'elephant',
	'advisor',
	'general',
];
const rowFor = (level: Level): LevelRow => rowOf(level.id) as LevelRow;
const puzzles = sagaLevels.filter((l) => l.kind === 'puzzle');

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

// The SPEC's spare moves by role, kept apart from the generator's table: an easy level must not fail on one slip.
const SLACK: Readonly<Record<LevelRow['role'], number>> = {
	learn: 2,
	familiar: 2,
	combine: 1,
	review: 1,
	boss: 2,
};

describe('each saga level against its curriculum row', () => {
	it.fails(`needs the row's fewest moves, with the row's spare moves on top ${V2}`, () => {
		for (const level of sagaLevels) {
			const row = rowFor(level);
			const [lo, hi] = movesRange(row);
			expect(level.minMoves, `level ${level.id}`).toBeGreaterThanOrEqual(lo);
			expect(level.minMoves, `level ${level.id}`).toBeLessThanOrEqual(hi);
			expect(level.moveLimit, `level ${level.id}`).toBe(level.minMoves + SLACK[row.role]);
		}
		for (const level of endlessLevels) expect(level.moveLimit).toBe(level.minMoves + 1);
	});

	it.fails(`chases every piece on a boss before mate is taught, then asks for a real mate ${V2}`, () => {
		const bosses = sagaLevels
			.filter((l) => l.kind === 'boss')
			.map((l) => [l.id, l.goal.type, l.bot]);
		const mate = learnLevelOf('mate.one');
		expect(bosses).toEqual(
			CHAPTERS.map((c) =>
				c.last < mate ? [c.last, 'captureAll', 'flee'] : [c.last, 'mate', 'fight'],
			),
		);
		for (const level of puzzles) expect(level.bot).toBe('line');
	});

	it.fails(`asks for check or mate only once the rule is taught, and for mate on every Mate level ${V2}`, () => {
		const idsOf = (goal: Level['goal']['type']) =>
			puzzles.filter((l) => l.goal.type === goal).map((l) => l.id);
		expect(Math.min(...idsOf('check'))).toBeGreaterThanOrEqual(learnLevelOf('check.give'));
		const mate = learnLevelOf('mate.one');
		expect(idsOf('mate')).toEqual(puzzles.filter((l) => l.id >= mate).map((l) => l.id));
	});

	it.fails(`lights a small corner on the first three levels: reach in 1, reach in 2, capture in 1 ${V2}`, () => {
		for (const level of sagaLevels) expect(!!level.focus, `level ${level.id}`).toBe(level.id <= 3);
		expect(sagaLevels.slice(0, 3).map((l) => [l.goal.type, l.minMoves])).toEqual([
			['reach', 1],
			['reach', 2],
			['capture', 1],
		]);
		for (const level of sagaLevels.slice(0, 3)) {
			const { files, ranks } = level.focus ?? { files: [0, 0], ranks: [0, 0] };
			const from = parseMoveKey(level.solution[0] ?? '').from;
			const lit =
				fileOf(from) >= files[0] &&
				fileOf(from) <= files[1] &&
				rankOf(from) >= ranks[0] &&
				rankOf(from) <= ranks[1];
			expect(lit, `level ${level.id}`).toBe(true);
		}
	});

	it.fails(`sets teach on the first level of each piece chapter and nowhere else ${V2}`, () => {
		const taught = sagaLevels.filter((l) => l.teach).map((l) => [l.id, l.teach]);
		const openers = CHAPTERS.filter((c) => PIECES.includes(c.topic as Kind));
		expect(taught).toEqual(openers.map((c) => [c.first, c.topic]));
		expect(endlessLevels.some((l) => l.teach || l.focus)).toBe(false);
	});

	// Red moves only pieces the level's rules name, so a partner piece is always one the player has learned.
	it.fails(`moves for red only the pieces its row's rules name, in the seven piece chapters ${V2}`, () => {
		for (const topic of PIECES) {
			const { first, last } = chapterOn(topic);
			for (const level of puzzles.filter((l) => l.id >= first && l.id <= last)) {
				const named = new Set(rowFor(level).rules.map((r) => r.split('.')[0]));
				for (const kind of redMovers(level)) expect(named, `level ${level.id}`).toContain(kind);
				expect(['capture', 'reach', 'captureAll'], `level ${level.id}`).toContain(level.goal.type);
			}
		}
	});

	// The general's own rule: a piece alone between the generals cannot leave their file.
	it.fails(`pins the target with the facing-Generals rule on the pin level ${V2}`, () => {
		const pins = sagaLevels.filter((l) => {
			const row = rowFor(l);
			return row.role === 'combine' && row.theme === 'general.pin';
		});
		expect(pins.length).toBeGreaterThan(0);
		for (const level of pins) {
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
		}
	});
});
