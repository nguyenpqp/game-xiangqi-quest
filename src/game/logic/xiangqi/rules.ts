import { generalAttacked, generalAttackedAt, generalSquare } from './check';
import { pushTargets } from './targets';
import {
	type Move,
	opponent,
	type Piece,
	type Position,
	type Side,
	SQUARES,
	type Square,
} from './types';

export type Outcome = 'checkmate' | 'stalemate';

export interface MoveResult {
	position: Position;
	captured: Piece | null;
}

/**
 * Appends the legal moves of `side`'s piece on `from` to `out`, up to `limit` moves in all. `cells`
 * is a scratch copy of the board: each move is made and taken back in place. `general` is the
 * square of `side`'s general. With `captures`, only moves that take a piece.
 */
function pushLegal(
	cells: (Piece | null)[],
	side: Side,
	general: Square,
	from: Square,
	buf: Square[],
	out: Move[],
	limit: number,
	captures: boolean,
): void {
	const p = cells[from];
	if (!p || p.side !== side) return;
	buf.length = 0;
	pushTargets(cells, from, buf, false);
	for (let i = 0; i < buf.length; i++) {
		const to = buf[i] as Square;
		const captured = cells[to] ?? null;
		if (captures && !captured) continue;
		cells[to] = p;
		cells[from] = null;
		const legal = !generalAttackedAt(cells, side, p.kind === 'general' ? to : general);
		cells[from] = p;
		cells[to] = captured;
		if (legal) {
			out.push({ from, to });
			if (out.length >= limit) return;
		}
	}
}

function collect(pos: Position, from: Square | undefined, limit: number, captures = false): Move[] {
	const cells = pos.board.slice();
	const general = generalSquare(cells, pos.turn);
	const buf: Square[] = [];
	const out: Move[] = [];
	const [lo, hi] = from === undefined ? [0, SQUARES] : [from, from + 1];
	for (let sq = lo; sq < hi && out.length < limit; sq++) {
		pushLegal(cells, pos.turn, general, sq, buf, out, limit, captures);
	}
	return out;
}

export function legalMoves(pos: Position, from?: Square): Move[] {
	return collect(pos, from, Number.POSITIVE_INFINITY);
}

/** The legal moves that take a piece, in `legalMoves` order. */
export const legalCaptures = (pos: Position): Move[] =>
	collect(pos, undefined, Number.POSITIVE_INFINITY, true);

/** Plays `move` without checking it is legal; the turn passes to the other side. */
export function applyMove(pos: Position, move: Move): MoveResult {
	const board = pos.board.slice();
	const captured = board[move.to] ?? null;
	board[move.to] = board[move.from] ?? null;
	board[move.from] = null;
	return { position: { board, turn: opponent(pos.turn) }, captured };
}

/** `to` is a square the piece on `from` may go to by its kind's rule, check and pins ignored. */
export function reaches(pos: Position, from: Square, to: Square): boolean {
	const out: Square[] = [];
	pushTargets(pos.board, from, out, false);
	return out.includes(to);
}

export function inCheck(pos: Position, side: Side): boolean {
	return generalAttacked(pos.board, side);
}

/**
 * Squares the pieces of `side` attack, pins ignored. Squares that hold a piece of `side` count, so
 * the set shows which pieces are defended. The flying-general rule adds no squares.
 */
export function attackedBy(pos: Position, side: Side): Set<Square> {
	const buf: Square[] = [];
	for (let sq = 0; sq < SQUARES; sq++) {
		if (pos.board[sq]?.side === side) pushTargets(pos.board, sq, buf, true);
	}
	return new Set(buf);
}

export function outcome(pos: Position): Outcome | null {
	if (collect(pos, undefined, 1).length > 0) return null;
	return inCheck(pos, pos.turn) ? 'checkmate' : 'stalemate';
}
