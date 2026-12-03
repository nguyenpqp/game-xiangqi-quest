import { blackKindsAt, blackMovesAt, type Goal, redKindsAt } from '../../src/game/config/index.ts';
import type { Kind, Move, Position, Side, Square } from '../../src/game/logic/xiangqi/index.ts';
import { BLACK_HALF, homeOf } from './board.ts';
import type { Rng } from './rng.ts';

/**
 * The kinds a level lets on its board (SPEC §4.3): red's, black's, and the black kinds that may move. A black kind
 * that may not move yet stands on black's half.
 */
export interface Cast {
	readonly red: ReadonlySet<Kind>;
	readonly black: ReadonlySet<Kind>;
	readonly blackMoves: ReadonlySet<Kind>;
}

export const castAt = (id: number): Cast => ({
	red: redKindsAt(id),
	black: blackKindsAt(id),
	blackMoves: blackMovesAt(id),
});

/** Every kind: the record makes a new `Kind` fail typecheck here until it is listed. */
const ALL_KINDS: ReadonlySet<Kind> = new Set(
	Object.keys({
		general: 0,
		advisor: 0,
		elephant: 0,
		horse: 0,
		chariot: 0,
		cannon: 0,
		soldier: 0,
	} satisfies Record<Kind, 0>) as Kind[],
);

/** Every kind on both sides, each free to move: the endless recipes. */
export const EVERY: Cast = { red: ALL_KINDS, black: ALL_KINDS, blackMoves: ALL_KINDS };

/** The points a `side` piece of `kind` may start on; none when the cast leaves the kind out. */
export function homeIn(cast: Cast, side: Side, kind: Kind): Square[] {
	if (!cast[side].has(kind)) return [];
	const home = homeOf(side, kind);
	return side === 'black' && !cast.blackMoves.has(kind)
		? home.filter((sq) => BLACK_HALF.includes(sq))
		: home;
}

/** The kinds of `kinds` the cast lets `side` place. */
export const allowed = <K extends Kind>(cast: Cast, side: Side, kinds: readonly K[]): K[] =>
	kinds.filter((k) => cast[side].has(k));

/** A kind of `kinds` the cast lets `side` place, or null. */
export function pickKind<K extends Kind>(
	rng: Rng,
	cast: Cast,
	side: Side,
	kinds: readonly K[],
): K | null {
	const fits = allowed(cast, side, kinds);
	return fits.length ? rng.pick(fits) : null;
}

/** A kind of `kinds` that the cast lets stand on `sq` for `side`, or null. */
export function kindOn(
	rng: Rng,
	cast: Cast,
	side: Side,
	kinds: readonly Kind[],
	sq: Square,
): Kind | null {
	const fits = kinds.filter((k) => homeIn(cast, side, k).includes(sq));
	return fits.length ? rng.pick(fits) : null;
}

/** Orders black's replies that resist equally long, lowest first. */
export type ReplyRank = (pos: Position, move: Move, goal: Goal) => number;

/** On a `flee` row the marked piece's own move first, then the General's, then a kind that may move. */
export const replyRank =
	(cast: Cast, flee: boolean): ReplyRank =>
	(pos, move, goal) => {
		if (flee && goal.type === 'capture' && move.from === goal.square) return 0;
		const kind = pos.board[move.from]?.kind;
		if (kind === 'general') return 1;
		return kind && cast.blackMoves.has(kind) ? 2 : 3;
	};
