import type { Lesson } from '../../src/game/config/index.ts';
import {
	fileOf,
	type Kind,
	legalMoves,
	rankOf,
	type Side,
	type Square,
} from '../../src/game/logic/xiangqi/index.ts';
import { homeOf, type Placement, rect } from './board.ts';
import { near, type Start } from './recipe.ts';
import type { Rng } from './rng.ts';

/** A drill's own placements: for a capture goal the target first; `t` is the target or the goal's centre. */
export interface Motif {
	pieces: Placement[];
	t: Square;
	/** The reach goal's square, exactly; near `t` when left out. */
	star?: readonly Square[];
	redGeneral?: readonly Square[];
	blackGeneral?: readonly Square[];
}

export interface Drill {
	lesson: Lesson;
	goal: 'capture' | 'reach' | 'check' | 'captureAll';
	moves: readonly [number, number];
	/** The piece the drill teaches: it makes every red move of the fastest wins. */
	mover?: Kind;
	/** Red pieces besides the general and the mover. */
	extra?: Kind[];
	/** Red and black pieces that only stand in the way: [red, black]. */
	walls?: [number, number];
	/** Black chariots, horses or cannons that guard squares. */
	guards?: number;
	/** The kinds a guard may be; chariot, horse or cannon by default. */
	guardKinds?: readonly Kind[];
	stuck?: boolean;
	/** The target, a screen of this side (either when 'any') and the mover stand on one line, in that order. */
	screen?: Side | 'any';
	/** The extra red pieces start within this many points of the target. */
	extraNear?: number;
	target?: { kinds: Kind[]; area: readonly Square[] };
	/** Where the mover starts, given the target or star square. */
	from?: (t: Square) => readonly Square[];
	teach?: Kind;
	accept?: (s: Start) => boolean;
	/** Places the lesson's motif on purpose, in place of the random target, screen and mover. */
	motif?: (rng: Rng) => Motif | null;
	/** Red kinds the solution must move. */
	uses?: Kind[];
}

/** Squares from which a horse jumps onto `t`, its leg aside. */
export const horseFrom = (t: Square): Square[] =>
	near(t, 2).filter((s) => {
		const df = Math.abs(fileOf(s) - fileOf(t));
		const dr = Math.abs(rankOf(s) - rankOf(t));
		return df + dr === 3 && df > 0 && dr > 0;
	});

/**
 * The flying-general rule pins the target: it stands alone between the two generals, so it cannot
 * leave their file, yet it could flee if the red general stepped aside.
 */
export function pinnedByGeneral({ position, goal }: Start): boolean {
	if (goal.type !== 'capture') return false;
	const t = goal.square;
	const offFile = (board: Start['position']['board']) =>
		legalMoves({ board, turn: 'black' }, t).some((m) => fileOf(m.to) !== fileOf(t));
	if (offFile(position.board)) return false;
	const g = position.board.findIndex((p) => p?.side === 'red' && p.kind === 'general');
	const aside = [g - 1, g + 1].find(
		(s) => homeOf('red', 'general').includes(s) && !position.board[s],
	);
	if (aside === undefined) return false;
	const board = [...position.board];
	board[aside] = board[g] ?? null;
	board[g] = null;
	return offFile(board);
}

const INVADERS: Kind[] = ['soldier', 'horse', 'cannon'];
const R = (kind: Kind): readonly Square[] => homeOf('red', kind);
export const around = (r: number) => (t: Square) => near(t, r);
/** Beside the target on its rank: a soldier across the river steps sideways onto it. */
export const beside = (t: Square) => near(t, 1).filter((s) => rankOf(s) === rankOf(t) && s !== t);
export const invader = (kind: Kind) => ({ kinds: INVADERS, area: R(kind) });
export const pinned = { kinds: ['horse', 'cannon'] as Kind[], area: rect(4, 4, 0, 9) };
