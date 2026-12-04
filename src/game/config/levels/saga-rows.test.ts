import { describe, expect, it } from 'vitest';
import {
	applyMove,
	fileOf,
	type Kind,
	legalMoves,
	type Position,
	parseFen,
	parseMoveKey,
} from '../../logic/xiangqi';
import { CHAPTERS, chapterOn } from '../chapters';
import { CURRICULUM, type LevelRow, learnLevelOf, movesRange, rowOf } from '../curriculum';
import type { Level } from '../level-types';
import { kindsOn } from '../piece-meetings';
import type { Play } from '../playout';
import { endlessLevels, sagaLevels } from './index';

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
/** The saga levels with a stored line; the rest are played out against the bot. */
const lined = sagaLevels.filter((l) => l.kind === 'puzzle' || l.kind === 'boss');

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
	it("needs the row's fewest moves, with the row's spare moves on top", () => {
		for (const level of lined) {
			const row = rowFor(level);
			const [lo, hi] = movesRange(row);
			expect(level.minMoves, `level ${level.id}`).toBeGreaterThanOrEqual(lo);
			expect(level.minMoves, `level ${level.id}`).toBeLessThanOrEqual(hi);
			expect(level.moveLimit, `level ${level.id}`).toBe(level.minMoves + SLACK[row.role]);
		}
		for (const level of endlessLevels) expect(level.moveLimit).toBe(level.minMoves + 1);
	});

	// The Opening's boss wins material on a board a few moves from the start, where a mate is out of reach.
	it('chases every piece on a boss before mate is taught, then asks for a real mate but on the Opening', () => {
		const bosses = sagaLevels
			.filter((l) => rowFor(l).role === 'boss')
			.map((l) => [l.id, l.goal.type]);
		const mate = learnLevelOf('mate.one');
		const goalOf = (c: (typeof CHAPTERS)[number]) =>
			c.topic === 'opening' ? 'capture' : c.last < mate ? 'captureAll' : 'mate';
		expect(bosses).toEqual(CHAPTERS.map((c) => [c.last, goalOf(c)]));
	});

	it('plays flee or fight only on a row that names that bot, and line everywhere else', () => {
		for (const level of lined)
			expect(level.bot, `level ${level.id}`).toBe(rowFor(level).bot ?? 'line');
	});

	// The generated bank must match its row: the stuck rule and the Hint's proof read the Strength from the row.
	it('plays each endgame row of A whole game out as its row says', () => {
		const endgames = sagaLevels.filter((l) => rowFor(l).play?.kind === 'endgame');
		expect(endgames.length).toBeGreaterThan(0);
		for (const level of endgames) {
			const play = rowFor(level).play as Play & { kind: 'endgame' };
			const [lo, hi] = movesRange(rowFor(level));
			expect([level.kind, level.bot, level.goal.type, level.solution]).toEqual([
				'endgame',
				play.strength,
				'mate',
				[],
			]);
			expect(level.minMoves).toBeGreaterThanOrEqual(lo);
			expect(level.minMoves).toBeLessThanOrEqual(hi);
			expect(level.moveLimit).toBe(level.minMoves + Math.ceil(level.minMoves / 2));
		}
	});

	// A kind the player has not met yet comes with a card of its own, so it may show only where the table puts it.
	it("first shows each kind on its meet row, else on its chapter's first level", () => {
		for (const kind of PIECES.filter((k) => k !== 'general')) {
			const meet = CURRICULUM.find((r) => r.role === 'familiar' && r.meets === kind)?.id;
			const shown = sagaLevels.find((l) => kindsOn(l).has(kind));
			expect(shown?.id, `kind ${kind}`).toBe(meet ?? chapterOn(kind).first);
		}
	});

	it('asks for check or mate only once the rule is taught, and for mate on every Mate level', () => {
		const idsOf = (goal: Level['goal']['type']) =>
			puzzles.filter((l) => l.goal.type === goal).map((l) => l.id);
		expect(Math.min(...idsOf('check'))).toBeGreaterThanOrEqual(learnLevelOf('check.give'));
		const mate = learnLevelOf('mate.one');
		const mateEnd = chapterOn('mate23').last;
		expect(idsOf('mate')).toEqual(
			puzzles.filter((l) => l.id >= mate && l.id <= mateEnd).map((l) => l.id),
		);
	});

	it('opens with reach in 1, reach in 2, capture in 1', () => {
		expect(sagaLevels.slice(0, 3).map((l) => [l.goal.type, l.minMoves])).toEqual([
			['reach', 1],
			['reach', 2],
			['capture', 1],
		]);
	});

	it('sets teach on the first level of each piece chapter and nowhere else', () => {
		const taught = sagaLevels.filter((l) => l.teach).map((l) => [l.id, l.teach]);
		const openers = CHAPTERS.filter((c) => PIECES.includes(c.topic as Kind));
		expect(taught).toEqual(openers.map((c) => [c.first, c.topic]));
		expect(endlessLevels.some((l) => l.teach)).toBe(false);
	});

	// SPEC D15: a partner piece, like the Chariot that takes past a refused Elephant, is always one the player has learned.
	it('moves for red only kinds whose chapter has opened, in the seven piece chapters', () => {
		for (const topic of PIECES) {
			const { first, last } = chapterOn(topic);
			for (const level of puzzles.filter((l) => l.id >= first && l.id <= last)) {
				for (const kind of redMovers(level))
					expect(chapterOn(kind).first, `level ${level.id} ${kind}`).toBeLessThanOrEqual(level.id);
				expect(['capture', 'reach', 'captureAll'], `level ${level.id}`).toContain(level.goal.type);
			}
		}
	});

	// The general's own rule: a piece alone between the generals cannot leave their file.
	it('pins the target with the facing-Generals rule on the pin level', () => {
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
