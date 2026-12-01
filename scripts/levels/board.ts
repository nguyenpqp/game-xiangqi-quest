import {
	fileOf,
	inCheck,
	type Kind,
	outcome,
	type Piece,
	type Position,
	RANKS,
	rankOf,
	type Side,
	SQUARES,
	type Square,
	square,
} from '../../src/game/logic/xiangqi/index.ts';
import type { Rng } from './rng.ts';

/** Squares in files [f0, f1] and ranks [r0, r1], inclusive. Rank 0 is black's back rank. */
export function rect(f0: number, f1: number, r0: number, r1: number): Square[] {
	const out: Square[] = [];
	for (let r = r0; r <= r1; r++) for (let f = f0; f <= f1; f++) out.push(square(f, r));
	return out;
}

export const ALL = rect(0, 8, 0, 9);
export const BLACK_HALF = rect(0, 8, 0, 4);

/** Mirrors a red-side square to black's side, so one list serves both sides. */
const flip = (sq: Square): Square => square(fileOf(sq), RANKS - 1 - rankOf(sq));
const red = (cells: [number, number][]): Square[] => cells.map(([f, r]) => square(f, r));

const RED_HOME: Record<Kind, Square[]> = {
	general: rect(3, 5, 7, 9),
	advisor: red([
		[3, 9],
		[5, 9],
		[4, 8],
		[3, 7],
		[5, 7],
	]),
	elephant: red([
		[2, 9],
		[6, 9],
		[0, 7],
		[4, 7],
		[8, 7],
		[2, 5],
		[6, 5],
	]),
	// Before the river a soldier stands on its own file; across it, anywhere.
	soldier: [
		...rect(0, 8, 0, 4),
		...red(
			[0, 2, 4, 6, 8].flatMap((f) => [
				[f, 5],
				[f, 6],
			]) as [number, number][],
		),
	],
	horse: ALL,
	chariot: ALL,
	cannon: ALL,
};

/** Squares a piece of this side and kind can stand on in a real game. */
export function homeOf(side: Side, kind: Kind): Square[] {
	const squares = RED_HOME[kind];
	return side === 'red' ? squares : squares.map(flip);
}

const MAX: Record<Kind, number> = {
	general: 1,
	advisor: 2,
	elephant: 2,
	horse: 2,
	chariot: 2,
	cannon: 2,
	soldier: 5,
};

export interface Placement {
	side: Side;
	kind: Kind;
	/** Where it may go; intersected with the squares its kind can stand on. */
	area?: readonly Square[];
}

/** Places the pieces in order on free squares, red to move; null when one has no square left. */
export function place(
	rng: Rng,
	placements: readonly Placement[],
): { position: Position; at: Square[] } | null {
	const board: (Piece | null)[] = Array.from({ length: SQUARES }, () => null);
	const at: Square[] = [];
	for (const { side, kind, area } of placements) {
		const home = homeOf(side, kind);
		const free = (area ?? home).filter((sq) => !board[sq] && home.includes(sq));
		if (free.length === 0) return null;
		const sq = rng.pick(free);
		board[sq] = { side, kind };
		at.push(sq);
	}
	return { position: { board, turn: 'red' }, at };
}

/**
 * A start a real game could reach, red to move: piece counts and squares fit each kind, soldiers
 * short of the river keep to separate files, neither general is in check (so the generals do not
 * face each other), and both sides have a legal move.
 */
export function isFairStart(pos: Position): boolean {
	if (pos.turn !== 'red') return false;
	const counts = new Map<string, number>();
	const soldierFiles = new Set<string>();
	for (let sq = 0; sq < SQUARES; sq++) {
		const p = pos.board[sq];
		if (!p) continue;
		const id = `${p.side}-${p.kind}`;
		counts.set(id, (counts.get(id) ?? 0) + 1);
		if ((counts.get(id) ?? 0) > MAX[p.kind] || !homeOf(p.side, p.kind).includes(sq)) return false;
		const beforeRiver = p.side === 'red' ? rankOf(sq) >= 5 : rankOf(sq) <= 4;
		if (p.kind === 'soldier' && beforeRiver) {
			const file = `${p.side}${fileOf(sq)}`;
			if (soldierFiles.has(file)) return false;
			soldierFiles.add(file);
		}
	}
	if (inCheck(pos, 'black') || inCheck(pos, 'red')) return false;
	return outcome(pos) === null && outcome({ ...pos, turn: 'black' }) === null;
}
