import { describe, expect, it } from 'vitest';
import { moveKey, parseFen, parseMoveKey } from './fen';
import {
	allowedMoves,
	drawnByRepeat,
	repeatOf,
	repeatWarning,
	type Seen,
	seenAfter,
	seenAt,
	type Trail,
} from './repetition';
import { applyMove, legalMoves } from './rules';
import type { Position } from './types';

/** Plays `line` from `fen`, each move legal, and keeps the trail a round under the repeat rules keeps. */
function walk(fen: string, line: readonly string[]): { position: Position; trail: Seen[] } {
	let position = parseFen(fen);
	const trail = [seenAt(position)];
	for (const key of line) {
		expect(legalMoves(position).map(moveKey)).toContain(key);
		trail.push(seenAfter(position, parseMoveKey(key)));
		position = applyMove(position, parseMoveKey(key)).position;
	}
	return { position, trail };
}

const keys = (position: Position, trail: Trail): string[] =>
	allowedMoves(trail, position).map(moveKey);

/** Red's Chariot checks from a9 and a8 while the black General steps between e9 and e8. */
const CHECK_LOOP = ['a8a9', 'e9e8', 'a9a8', 'e8e9'];
const idle = (key: string): Seen => ({ key, check: false, chased: [], move: null });
const checking = (key: string): Seen => ({ key, check: true, chased: [], move: null });

/** Red's Chariot follows a loose black Horse between c7 and a6, up to red's third same chase (a0c0). */
const CHASE_FEN = '4k4/9/2n6/9/9/9/9/9/9/1R1K5 w';
const CHASE_LINE = ['b0c0', 'c7a6', 'c0a0', 'a6c7', 'a0c0', 'c7a6', 'c0a0', 'a6c7'];

describe('the repeat rules', () => {
	// A player who checks to and fro forever would never lose: the third same check is not on offer.
	it('ban the third check of a loop where only one side checked, and no other move', () => {
		const { position, trail } = walk('4k4/9/9/9/9/9/9/9/9/R2K5 w', [
			'a0a9',
			'e9e8',
			'a9a8',
			'e8e9',
			...CHECK_LOOP,
		]);
		expect(repeatOf(trail, position, parseMoveKey('a8a9'))).toBe('perpetualCheck');
		const others = legalMoves(position)
			.map(moveKey)
			.filter((k) => k !== 'a8a9');
		expect(keys(position, trail)).toEqual(others);
	});

	// The checked side has no choice but to step away: it must not be punished, and the checker must change.
	it('let the checked side step into a third occurrence, with no draw, and then ban the checker', () => {
		const start = '4k4/R8/9/9/9/9/9/9/9/3K5 w';
		const before = walk(start, [...CHECK_LOOP, ...CHECK_LOOP.slice(0, 3)]);
		expect(repeatOf(before.trail, before.position, parseMoveKey('e8e9'))).toBeNull();
		const after = walk(start, [...CHECK_LOOP, ...CHECK_LOOP]);
		expect(drawnByRepeat(after.trail)).toBe(false);
		expect(repeatOf(after.trail, after.position, parseMoveKey('a8a9'))).toBe('perpetualCheck');
	});

	// Hand-built trail: a loop of checks by both sides is fair to both, so the third occurrence is a draw.
	it('draw on the third occurrence when both sides checked through the loop', () => {
		const loop = ['A', 'B', 'C', 'D'].map(checking);
		const trail: Seen[] = [...loop, ...loop, loop[0] as Seen];
		expect(drawnByRepeat(trail.slice(0, 5))).toBe(false);
		expect(drawnByRepeat(trail)).toBe(true);
	});

	// Two players who shuffle and never make progress end the game; the second time is only a warning.
	it('draw idle shuffles on the third occurrence, not the second', () => {
		const shuffle = ['d0d1', 'f9f8', 'd1d0', 'f8f9'];
		const { trail } = walk('5k3/9/9/9/9/9/9/9/9/3K5 w', [...shuffle, ...shuffle]);
		const drawn = trail.map((_, i) => drawnByRepeat(trail.slice(0, i + 1)));
		expect(drawn).toEqual([false, false, false, false, false, false, false, false, true]);
		expect(repeatWarning(trail.slice(0, 5))).toBe('draw');
	});

	// After a move the other side is to move: the same board is not the same position.
	it('count the same board with the other side to move as another position', () => {
		const board = '5k3/9/9/9/9/9/9/9/9/3K5';
		expect(seenAt(parseFen(`${board} w`)).key).not.toBe(seenAt(parseFen(`${board} b`)).key);
	});

	// Hand-built trail around a real position: red's one legal move would be the third same check, so red is stuck.
	it('leave no allowed move to a side whose every legal move is banned', () => {
		const position = parseFen('3k5/9/9/9/9/9/9/3r1n3/3R5/3K5 w');
		const only = parseMoveKey('d1d2');
		expect(legalMoves(position)).toEqual([only]);
		const banned = seenAt(applyMove(position, only).position);
		const trail: Seen[] = [
			idle('start'),
			banned,
			idle('b1'),
			checking('r1'),
			idle('b2'),
			banned,
			idle('b3'),
			checking('r2'),
			seenAt(position),
		];
		expect(allowedMoves(trail, position)).toEqual([]);
		expect(allowedMoves(trail.slice(0, 5), position)).toEqual([only]);
	});
});

/** A hand-built entry: the move `from`-`to` into `key`, chasing the pieces on `chased`. */
const by = (key: string, from: number, to: number, chased: number[] = [], check = false): Seen => ({
	key,
	check,
	chased,
	move: { from, to },
});

describe('the chase rule', () => {
	// A player who chases one loose piece to and fro forever would never let the game end.
	it('bans the third chase of one piece when the other side only fled', () => {
		const { position, trail } = walk(CHASE_FEN, CHASE_LINE);
		expect(repeatOf(trail, position, parseMoveKey('a0c0'))).toBe('perpetualChase');
		expect(keys(position, trail)).not.toContain('a0c0');
		expect(keys(position, trail)).toContain('a0b0');
	});

	it('warns the chaser at the second occurrence', () => {
		const { trail } = walk(CHASE_FEN, CHASE_LINE.slice(0, 5));
		expect(repeatWarning(trail)).toBe('perpetualChase');
	});

	// The fleeing side has no other way to keep its piece: its step into the third occurrence is free.
	it('lets the chased side step into a third occurrence', () => {
		const { position, trail } = walk(CHASE_FEN, CHASE_LINE.slice(0, 7));
		expect(repeatOf(trail, position, parseMoveKey('a6c7'))).toBeNull();
	});

	// Hand-built: red's piece 30-31 and black's piece 10-11 each flee and attack the other in turn. Equal blame.
	it('draws a loop where both sides chased', () => {
		const loop = [
			by('B', 30, 31, [10]),
			by('C', 10, 11, [31]),
			by('D', 31, 30, [11]),
			by('A', 11, 10, [30]),
		];
		const trail: Seen[] = [idle('A'), ...loop, ...loop];
		expect(drawnByRepeat(trail.slice(0, 8))).toBe(false);
		expect(drawnByRepeat(trail)).toBe(true);
	});

	// Hand-built: an attack on one piece, then on another, threatens nothing for good: both idle, a draw.
	it('counts attacks on different pieces as no chase', () => {
		const loop = [by('B', 30, 31, [10]), by('C', 40, 41), by('D', 31, 30, [12]), by('A', 41, 40)];
		const trail: Seen[] = [idle('A'), ...loop, ...loop];
		expect(drawnByRepeat(trail)).toBe(true);
	});

	// Hand-built: red checks every move while black chases; the check is the higher class, so red must change.
	it('ranks a check above a chase', () => {
		const loop = [
			by('B', 30, 31, [], true),
			by('C', 10, 11, [31]),
			by('D', 31, 30, [], true),
			by('A', 11, 10, [30]),
		];
		expect(drawnByRepeat([idle('A'), ...loop, ...loop])).toBe(false);
		expect(repeatWarning([idle('A'), ...loop])).toBeNull();
		expect(repeatWarning([idle('A'), ...loop, ...loop.slice(0, 3)])).toBe('perpetualCheck');
	});
});
