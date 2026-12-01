import type { Goal } from '../../src/game/config/index.ts';
import {
	fileOf,
	type Kind,
	type Position,
	rankOf,
	type Side,
	type Square,
} from '../../src/game/logic/xiangqi/index.ts';
import { ALL, type Placement } from './board.ts';
import type { Rng } from './rng.ts';

export interface Focus {
	files: [number, number];
	ranks: [number, number];
}

/** One sampled layout: the pieces in placing order, and what the goal points at. */
export interface Layout {
	pieces: Placement[];
	/** Capture goal: index in `pieces` of the black piece to take. */
	target?: number;
	/** Reach goal: where the star may go. */
	star?: readonly Square[];
}

export interface Start {
	position: Position;
	goal: Goal;
	/** Where each piece of the layout landed. */
	at: readonly Square[];
}

/** How to sample one level slot, and what a sample must prove to be kept. */
export interface Recipe {
	kind: 'puzzle' | 'boss';
	goal: Goal['type'];
	/** Null when this draw cannot make a layout. */
	layout(rng: Rng): Layout | null;
	/** Accepted range of the fewest red moves that force the goal. */
	moves: readonly [number, number];
	/** moveLimit = minMoves + slack. */
	slack: number;
	/** The solution's first move is the only one that wins within moveLimit. */
	unique: boolean;
	/** Every red move that wins fastest, and every red move of the solution, uses this kind. */
	mover?: Kind;
	/** The solution moves a red piece of each of these kinds at least once. */
	uses?: readonly Kind[];
	focus?: Focus;
	teach?: Kind;
	/** Solver nodes one sample may spend. */
	budget: number;
	/** Extra test of the start, before any search. */
	accept?(start: Start): boolean;
}

/** A recipe before the curriculum sets its slack and key-move rule. */
export type Draft = Omit<Recipe, 'slack' | 'unique'>;

export const piece = (side: Side, kind: Kind, area?: readonly Square[]): Placement =>
	area ? { side, kind, area } : { side, kind };

export const generals = (redArea?: readonly Square[]): Placement[] => [
	piece('black', 'general'),
	piece('red', 'general', redArea),
];

/** Squares at most `r` files and `r` ranks away from `sq`. */
export const near = (sq: Square, r: number): Square[] =>
	ALL.filter((s) => Math.abs(fileOf(s) - fileOf(sq)) <= r && Math.abs(rankOf(s) - rankOf(sq)) <= r);
