import type { Level } from '../../src/game/config/index.ts';
import {
	applyMove,
	fileOf,
	inCheck,
	type Kind,
	legalMoves,
	type Move,
	type Piece,
	type Position,
	parseFen,
	parseMoveKey,
	rankOf,
	type Side,
	type Square,
	square,
} from '../../src/game/logic/xiangqi/index.ts';
import { type Cells, HORSE, horseLeg, pushTargets } from '../../src/game/logic/xiangqi/targets.ts';

/** The squares strictly between two squares on one file or rank; null when they share neither. */
export function between(a: Square, b: Square): Square[] | null {
	const [fa, ra, fb, rb] = [fileOf(a), rankOf(a), fileOf(b), rankOf(b)];
	if (a === b || (fa !== fb && ra !== rb)) return null;
	const out: Square[] = [];
	const n = Math.max(Math.abs(fa - fb), Math.abs(ra - rb));
	for (let i = 1; i < n; i++)
		out.push(square(fa + i * Math.sign(fb - fa), ra + i * Math.sign(rb - ra)));
	return out;
}

/** How many king steps apart two squares stand: the larger of the file and rank gaps. */
export const chebyshev = (a: Square, b: Square): number =>
	Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));

/** The pieces strictly between two squares on one line; null when they share no line. */
export const piecesBetween = (cells: Cells, a: Square, b: Square): Piece[] | null =>
	between(a, b)?.flatMap((sq) => {
		const p = cells[sq];
		return p ? [p] : [];
	}) ?? null;

/** Squares the piece on `sq` attacks; for a Cannon, only those past its screen. */
export function attacksOf(cells: Cells, sq: Square): Square[] {
	const out: Square[] = [];
	pushTargets(cells, sq, out, true);
	return out;
}

/** Squares holding a piece of `side` and kind `kind`, all kinds when left out. */
export const squaresOf = (cells: Cells, side: Side, kind?: Kind): Square[] =>
	cells.flatMap((p, sq) => (p?.side === side && (!kind || p.kind === kind) ? [sq] : []));

export const generalOf = (cells: Cells, side: Side): Square =>
	squaresOf(cells, side, 'general')[0] ?? -1;

/** A Horse on `from` jumping onto `to`: its leg square, or null when `to` is no Horse jump away. */
export function legOf(from: Square, to: Square): Square | null {
	const df = fileOf(to) - fileOf(from);
	const dr = rankOf(to) - rankOf(from);
	return HORSE.some(([f, r]) => f === df && r === dr) ? horseLeg(from, df, dr) : null;
}

/** One red ply of a level's solution: the move, the piece that made it, and the positions around it. */
export interface Ply {
	move: Move;
	piece: Piece;
	captured: Piece | null;
	before: Position;
	after: Position;
}

/** The red plies of the solution, in order. */
export function redPlies(level: Pick<Level, 'fen' | 'solution'>): Ply[] {
	const out: Ply[] = [];
	let pos = parseFen(level.fen);
	for (const key of level.solution) {
		const move = parseMoveKey(key);
		const { position, captured } = applyMove(pos, move);
		const piece = pos.board[move.from] as Piece;
		if (pos.turn === 'red') out.push({ move, piece, captured, before: pos, after: position });
		pos = position;
	}
	return out;
}

export const redKinds = (level: Pick<Level, 'fen' | 'solution'>): Set<Kind> =>
	new Set(redPlies(level).map((p) => p.piece.kind));

/** Black can take back on the point where `ply` captured. */
export const retakable = ({ after, move }: Ply): boolean =>
	legalMoves(after).some((m) => m.to === move.to);

/**
 * The move to `to` opened a line onto the black General: the check stays with the moved piece taken off the board.
 * A piece that steps onto a Cannon's file as its screen makes the check, so it opens nothing.
 */
export function opensCheck(after: Position, to: Square): boolean {
	if (!inCheck(after, 'black')) return false;
	const board = after.board.slice();
	board[to] = null;
	return inCheck({ ...after, board }, 'black');
}
