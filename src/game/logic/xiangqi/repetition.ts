import { toFen } from './fen';
import { applyMove, inCheck, legalMoves } from './rules';
import type { Move, Position, Square } from './types';

/** One position of a round under the repeat rules, and whether the move into it gave check. */
export interface Seen {
	/** The board and the side to move: equal keys are one position. */
	readonly key: string;
	readonly check: boolean;
}

/** `trail[0]` is the round's start; one entry per ply after it, so the movers alternate. */
export type Trail = readonly Seen[];

/** Why the repeat rules refuse a move: it would give the same check a third time. */
export type Ban = 'perpetualCheck';

/** What a move into a position that came before means: a ban on its mover, or a draw. */
export type Repeat = Ban | 'draw';

export const seenAt = (position: Position): Seen => ({
	key: toFen(position),
	check: inCheck(position, position.turn),
});

/**
 * What `next`, played after the first `end` entries of `trail`, does once its position came `times` times or more
 * before. In the loop since its latest earlier occurrence, a side checks when every one of its moves gave check. The
 * mover checks and the other side does not: the move is banned. Both check or neither does: a draw. Else nothing: the
 * other side must change.
 */
function judge(trail: Trail, end: number, next: Seen, times: number): Repeat | null {
	let before = 0;
	let start = -1;
	// A key holds the side to move, so only every other entry can match.
	for (let i = end - 2; i >= 0 && before < times; i -= 2) {
		if ((trail[i] as Seen).key !== next.key) continue;
		if (start < 0) start = i;
		before++;
	}
	if (before < times) return null;
	let mover = next.check;
	let other = true;
	for (let i = start + 1; i < end; i++) {
		const { check } = trail[i] as Seen;
		if ((end - i) % 2 === 0) mover &&= check;
		else other &&= check;
	}
	if (mover === other) return 'draw';
	return mover ? 'perpetualCheck' : null;
}

/** What `move` would do under the repeat rules: close a third occurrence banned for its mover, or drawn. */
export const repeatOf = (trail: Trail, position: Position, move: Move): Repeat | null =>
	judge(trail, trail.length, seenAt(applyMove(position, move).position), 2);

/** No position came twice yet, so no move can make one the third time. */
export function noRepeat(trail: Trail): boolean {
	const keys = new Set<string>();
	for (const { key } of trail) {
		if (keys.has(key)) return false;
		keys.add(key);
	}
	return true;
}

/** The legal moves, of every piece or of the one on `from`, that the repeat rules do not ban. */
export function allowedMoves(trail: Trail, position: Position, from?: Square): Move[] {
	const moves = legalMoves(position, from);
	if (noRepeat(trail)) return moves;
	return moves.filter((m) => repeatOf(trail, position, m) !== 'perpetualCheck');
}

const lastMove = (trail: Trail, times: number): Repeat | null => {
	const seen = trail.at(-1);
	return seen ? judge(trail, trail.length - 1, seen, times) : null;
};

/** The last move made a position the third time in a loop where both sides checked, or neither did. */
export const drawnByRepeat = (trail: Trail): boolean => lastMove(trail, 2) === 'draw';

/**
 * The last move made a position the second time: the same loop once more would be banned for its mover, or a draw.
 * Null when it is the other side that must change.
 */
export const repeatWarning = (trail: Trail): Repeat | null => lastMove(trail, 1);
