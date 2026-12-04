import {
	type Kind,
	type Side,
	type Square,
	square,
} from '../../../src/game/logic/xiangqi/index.ts';
import { flip, type Placement, rect } from '../board.ts';
import { piece } from '../recipe.ts';
import type { Rng } from '../rng.ts';

/** A point given from black's side: row 0 is black's back rank, and red's point is the black one turned over. */
const sq = (side: Side, file: number, row: number): Square =>
	side === 'black' ? square(file, row) : flip(square(file, row));

type Pair = readonly [readonly [number, number], readonly [number, number]];
const ADVISORS: readonly Pair[] = [
	[
		[3, 0],
		[5, 0],
	],
	[
		[3, 0],
		[4, 1],
	],
	[
		[4, 1],
		[5, 0],
	],
];
const ELEPHANTS: readonly Pair[] = [
	[
		[2, 0],
		[6, 0],
	],
	[
		[2, 0],
		[4, 2],
	],
	[
		[4, 2],
		[6, 0],
	],
];

/** A side's General at home behind its Advisors and Elephants, on points a real game keeps them. */
function guard(rng: Rng, side: Side): Placement[] {
	const at = (kind: Kind, pair: Pair) => pair.map(([f, r]) => piece(side, kind, [sq(side, f, r)]));
	return [
		piece(side, 'general', [sq(side, 4, 0)]),
		...at('advisor', rng.pick(ADVISORS)),
		...at('elephant', rng.pick(ELEPHANTS)),
	];
}

/** Three or four Soldiers on their own files, each at home or one step up. */
function soldiers(rng: Rng, side: Side): Placement[] {
	const files = [0, 2, 4, 6, 8].filter(() => rng.int(5) > 0).slice(0, 4);
	return files.map((f) => piece(side, 'soldier', [sq(side, f, 3 + rng.int(2))]));
}

const ACTIVE: readonly Kind[] = ['chariot', 'chariot', 'horse', 'horse', 'cannon', 'cannon'];
/** Where each side's Chariots, Horses and Cannons stand in the middle of a game: its own half and the river. */
export const FIELD: Readonly<Record<Side, readonly Square[]>> = {
	black: rect(0, 8, 0, 6),
	red: rect(0, 8, 3, 9),
};

/** `count` of a side's Chariots, Horses and Cannons, less those the motif already placed. */
function actives(rng: Rng, side: Side, placed: readonly Placement[], count: number): Placement[] {
	const left = [...ACTIVE];
	for (const own of placed.filter((p) => p.side === side)) {
		const i = left.indexOf(own.kind);
		if (i >= 0) left.splice(i, 1);
	}
	const out: Placement[] = [];
	for (let k = count - (ACTIVE.length - left.length); k > 0 && left.length; k--)
		out.push(piece(side, left.splice(rng.int(left.length), 1)[0] as Kind, FIELD[side]));
	return out;
}

/** The row's own pieces; the black piece at `target`, when set, is the one to take. */
export interface Motif {
	readonly pieces: readonly Placement[];
	readonly target?: number;
}

const MIN_PIECES = 16;
const MAX_PIECES = 28;

/**
 * A board in the middle of a game: both Generals behind their guard, a few Soldiers, then the motif, then the
 * Chariots, Horses and Cannons the motif leaves, as many for each side.
 */
export const middle = (motif: (rng: Rng) => Motif) => (rng: Rng) => {
	const { pieces, target } = motif(rng);
	const home = [...guard(rng, 'black'), ...guard(rng, 'red')];
	const count = 3 + rng.int(2);
	const all = [
		...home,
		...pieces,
		...soldiers(rng, 'black'),
		...soldiers(rng, 'red'),
		...actives(rng, 'black', pieces, count),
		...actives(rng, 'red', pieces, count),
	];
	if (all.length < MIN_PIECES || all.length > MAX_PIECES)
		throw new Error(`a middle-game board of ${all.length} pieces`);
	return { pieces: all, ...(target === undefined ? {} : { target: home.length + target }) };
};
