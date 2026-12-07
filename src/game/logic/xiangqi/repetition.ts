import { chasedBy } from './chase';
import { toFen } from './fen';
import { applyMove, inCheck, legalMoves } from './rules';
import type { Move, Position, Square } from './types';

/** One position of a round under the repeat rules, and what the move into it did. */
export interface Seen {
	/** The board and the side to move: equal keys are one position. */
	readonly key: string;
	readonly check: boolean;
	/** The squares, in this position, of the enemy pieces the move into it chased (`chasedBy`). */
	readonly chased: readonly Square[];
	/** The move into this position; null at the round's start. */
	readonly move: Move | null;
}

/** `trail[0]` is the round's start; one entry per ply after it, so the movers alternate. */
export type Trail = readonly Seen[];

/** Why the repeat rules refuse a move: it would give the same check, or chase the same piece, a third time. */
export type Ban = 'perpetualCheck' | 'perpetualChase';

/** What a move into a position that came before means: a ban on its mover, or a draw. */
export type Repeat = Ban | 'draw';

/** `position` with no move into it: a round's start, or the base of `seenAfter`. */
export const seenAt = (position: Position): Seen => ({
	key: toFen(position),
	check: inCheck(position, position.turn),
	chased: [],
	move: null,
});

/** The position `move` makes from `before`, and whether it gave check or chased. */
export function seenAfter(before: Position, move: Move): Seen {
	const after = applyMove(before, move).position;
	return { ...seenAt(after), chased: chasedBy(before, move), move };
}

const RANK: Readonly<Record<Ban, number>> = { perpetualChase: 1, perpetualCheck: 2 };
const rank = (ban: Ban | null): number => (ban ? RANK[ban] : 0);

/**
 * The class of the side that made `loop[first]`, `loop[first + 2]` and so on: every move gave check, every move
 * chased one same piece, or neither (null). A chased piece is followed through the other side's moves: a loop has no
 * capture, so it can only step from `move.from` to `move.to`.
 */
function classOf(loop: readonly Seen[], first: number): Ban | null {
	let check = true;
	let chased: readonly Square[] | null = null;
	for (let i = 0; i < loop.length; i++) {
		const { check: gave, chased: now, move } = loop[i] as Seen;
		if ((i - first) % 2 !== 0) {
			if (chased && move) chased = chased.map((sq) => (sq === move.from ? move.to : sq));
			continue;
		}
		check &&= gave;
		chased = chased === null ? now : chased.filter((sq) => now.includes(sq));
	}
	if (check) return 'perpetualCheck';
	return chased && chased.length > 0 ? 'perpetualChase' : null;
}

/** The index of the latest earlier occurrence of `key` before entry `end`, once it came `times` times; else -1. */
function loopStart(trail: Trail, end: number, key: string, times: number): number {
	let before = 0;
	let start = -1;
	// A key holds the side to move, so only every other entry can match.
	for (let i = end - 2; i >= 0 && before < times; i -= 2) {
		if ((trail[i] as Seen).key !== key) continue;
		if (start < 0) start = i;
		before++;
	}
	return before < times ? -1 : start;
}

/**
 * What the position `key`, played after the first `end` entries of `trail`, does once it came `times` times before,
 * judged on the loop since its latest occurrence: the mover's class is higher, the move is banned; equal, a draw;
 * lower, nothing: the other side must change. `next` builds the entry only then, since a chase costs move generation.
 */
function judge(
	trail: Trail,
	end: number,
	key: string,
	times: number,
	next: () => Seen,
): Repeat | null {
	const start = loopStart(trail, end, key, times);
	if (start < 0) return null;
	const loop = [...trail.slice(start + 1, end), next()];
	const mover = classOf(loop, (loop.length - 1) % 2);
	const other = classOf(loop, loop.length % 2);
	if (mover === other) return 'draw';
	return rank(mover) > rank(other) ? mover : null;
}

/** What `move` would do under the repeat rules: close a third occurrence banned for its mover, or drawn. */
export const repeatOf = (trail: Trail, position: Position, move: Move): Repeat | null =>
	judge(trail, trail.length, toFen(applyMove(position, move).position), 2, () =>
		seenAfter(position, move),
	);

/** No position came twice yet, so no move can make one the third time. */
export function noRepeat(trail: Trail): boolean {
	const keys = new Set<string>();
	for (const { key } of trail) {
		if (keys.has(key)) return false;
		keys.add(key);
	}
	return true;
}

/** The ban the repeat rules put on `move`, if any. */
export function banOf(trail: Trail, position: Position, move: Move): Ban | null {
	const repeat = repeatOf(trail, position, move);
	return repeat === 'draw' ? null : repeat;
}

/** The legal moves, of every piece or of the one on `from`, that the repeat rules do not ban. */
export function allowedMoves(trail: Trail, position: Position, from?: Square): Move[] {
	const moves = legalMoves(position, from);
	if (noRepeat(trail)) return moves;
	return moves.filter((m) => !banOf(trail, position, m));
}

const lastMove = (trail: Trail, times: number): Repeat | null => {
	const end = trail.length - 1;
	const seen = trail[end];
	return seen ? judge(trail, end, seen.key, times, () => seen) : null;
};

/** The last move made a position the third time in a loop where both sides are of one class. */
export const drawnByRepeat = (trail: Trail): boolean => lastMove(trail, 2) === 'draw';

/**
 * The last move made a position the second time: the same loop once more would be banned for its mover, or a draw.
 * Null when it is the other side that must change.
 */
export const repeatWarning = (trail: Trail): Repeat | null => lastMove(trail, 1);
