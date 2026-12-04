import type { Topic } from '../../src/game/config/index.ts';
import { type Kind, type Square, square } from '../../src/game/logic/xiangqi/index.ts';
import { BLACK_HALF, homeOf, type Placement, RED_HALF, rect } from './board.ts';
import { allowed } from './cast.ts';
import { type Draft, generals, type Layout, type Lessoned, near, piece } from './recipe.ts';
import type { Rng } from './rng.ts';

const ATTACKERS: readonly Kind[] = ['chariot', 'horse', 'cannon', 'soldier'];
const DEFENDERS: readonly Kind[] = ['advisor', 'elephant'];

function attackLayout(rng: Rng): Layout {
	const pieces = generals();
	for (let k = rng.int(3); k > 0; k--) pieces.push(piece('black', rng.pick(DEFENDERS)));
	for (let k = 1 + rng.int(2); k > 0; k--)
		pieces.push(piece('black', rng.pick(ATTACKERS), rect(0, 8, 4, 9)));
	for (let k = 2 + rng.int(2); k > 0; k--)
		pieces.push(piece('red', rng.pick(ATTACKERS), rect(1, 7, 0, 3)));
	for (let k = rng.int(2); k > 0; k--) pieces.push(piece('red', rng.pick(DEFENDERS)));
	return { pieces };
}

export const mateRecipe = (lo: number, hi: number): Draft => ({
	kind: 'puzzle',
	goal: 'mate',
	layout: attackLayout,
	moves: [lo, hi],
	budget: 400_000,
});

type Shape = (rng: Rng) => Placement[];
const sq = (f: number, r: number) => square(f, r);
const UPPER = rect(0, 8, 0, 3);

/** The pieces that make each classic mate's shape; the rest of the board is random. */
const SHAPES = {
	'mate.horseCannon': () => [
		piece('red', 'horse', rect(2, 6, 0, 3)),
		piece('red', 'cannon', rect(0, 8, 0, 6)),
	],
	'mate.doubleChariot': () => [
		piece('red', 'chariot', rect(0, 8, 0, 4)),
		piece('red', 'chariot', rect(0, 8, 0, 4)),
	],
	'mate.doubleCannon': () => [
		piece('red', 'cannon', rect(3, 5, 0, 7)),
		piece('red', 'cannon', rect(3, 5, 0, 7)),
	],
	'mate.faceGeneral': () => [
		piece('red', 'general', rect(3, 5, 7, 9)),
		piece('red', 'chariot', UPPER),
	],
	// The General at home behind its Advisor, as the trough mate finds it; a Cannon, not a Chariot, helps the Horse.
	'mate.trough': (rng) => [
		piece('black', 'general', [sq(4, 0)]),
		piece('black', 'advisor', [sq(4, 1)]),
		piece('red', 'horse', near(rng.pick([sq(2, 1), sq(6, 1)]), 2)),
		piece('red', 'cannon', rect(0, 8, 0, 4)),
	],
	'mate.soldier': () => [
		piece('red', 'soldier', rect(2, 6, 0, 2)),
		piece('red', 'soldier', rect(2, 6, 0, 3)),
	],
	'mate.bottomChariot': () => [piece('red', 'chariot', UPPER)],
} satisfies Record<string, Shape>;

export type MateShape = keyof typeof SHAPES;

/** The shape first, then the Generals it leaves out, a few black defenders and attackers, and one red helper. */
function shapeLayout(shape: Shape, crowd: number): (rng: Rng) => Layout {
	return (rng) => {
		const pieces = shape(rng);
		const has = (side: 'red' | 'black') =>
			pieces.some((p) => p.side === side && p.kind === 'general');
		if (!has('black')) pieces.push(piece('black', 'general'));
		if (!has('red')) pieces.push(piece('red', 'general'));
		for (let k = rng.int(3) + crowd; k > 0; k--) pieces.push(piece('black', rng.pick(DEFENDERS)));
		pieces.push(piece('black', rng.pick(ATTACKERS), rect(0, 8, 4, 9)));
		for (let k = rng.int(2); k > 0; k--)
			pieces.push(piece('red', rng.pick(ATTACKERS), rect(1, 7, 0, 3)));
		return { pieces };
	};
}

/** A mate puzzle whose mate has the classic `shape`, among `crowd` more black defenders. */
export const shapedMate = (shape: MateShape, crowd: number): Lessoned => ({
	kind: 'puzzle',
	goal: 'mate',
	layout: shapeLayout(SHAPES[shape], crowd),
	budget: 400_000,
});

/**
 * A win by leaving black no move: the black General with `stuck` more black pieces, and one or two red Soldiers.
 * Soldiers seldom force a checkmate within the move limit, so the move that takes black's last move is often the one key.
 */
export const noMoves = (stuck: number): Lessoned => ({
	kind: 'puzzle',
	goal: 'mate',
	layout: (rng) => {
		const pieces = generals();
		for (let k = 1 + rng.int(2); k > 0; k--) pieces.push(piece('red', 'soldier', rect(2, 6, 0, 3)));
		for (let k = stuck; k > 0; k--) pieces.push(piece('black', rng.pick(DEFENDERS)));
		return { pieces };
	},
	budget: 400_000,
});

interface BossSpec {
	goal: 'captureAll' | 'mate';
	red: Kind[];
	black: Kind[];
	/** Where the black pieces stand; anywhere their kind may by default. */
	blackArea?: readonly Square[];
	/** Red kinds the solution must move; `red` by default. */
	uses?: Kind[];
}

/**
 * Each chapter's boss. Until mate is taught a boss chases black pieces down, with the chapter's piece in the
 * solution; from the Mate chapters on, a real endgame. The opening's boss stands on a full board, in its course.
 */
const BOSSES: Readonly<Partial<Record<Topic, BossSpec>>> = {
	chariot: { goal: 'captureAll', red: ['chariot'], black: ['soldier', 'soldier', 'soldier'] },
	// Soldiers on red's back rank run only along it, so the last can fall to a Cannon over the piece that took the first.
	cannon: {
		goal: 'captureAll',
		red: ['cannon', 'chariot'],
		black: ['soldier', 'soldier'],
		blackArea: rect(0, 8, 9, 9),
	},
	horse: {
		goal: 'captureAll',
		red: ['horse', 'chariot'],
		black: ['soldier', 'soldier'],
	},
	soldier: {
		goal: 'captureAll',
		red: ['soldier', 'soldier', 'chariot'],
		black: ['soldier', 'soldier'],
		blackArea: RED_HALF,
		uses: ['soldier'],
	},
	elephant: {
		goal: 'captureAll',
		red: ['elephant', 'chariot'],
		black: ['soldier', 'soldier'],
		blackArea: homeOf('red', 'elephant'),
	},
	advisor: {
		goal: 'captureAll',
		red: ['advisor', 'chariot'],
		black: ['soldier', 'cannon'],
		blackArea: RED_HALF,
	},
	general: {
		goal: 'captureAll',
		red: ['horse', 'chariot'],
		black: ['soldier', 'soldier'],
		blackArea: rect(2, 6, 6, 9),
		uses: ['general', 'chariot'],
	},
	check: { goal: 'captureAll', red: ['chariot', 'horse'], black: ['soldier', 'advisor'] },
	mate1: { goal: 'mate', red: ['chariot', 'horse'], black: ['advisor', 'advisor'] },
	mate23: {
		goal: 'mate',
		red: ['chariot', 'cannon'],
		black: ['advisor', 'advisor', 'elephant'],
	},
};

/** A red piece of `kind` may stand past the river. */
const crosses = (kind: Kind): boolean => homeOf('red', kind).some((s) => BLACK_HALF.includes(s));

/** The chapters whose boss this file draws; a course may write its own boss instead. */
export const BOSS_TOPICS = Object.keys(BOSSES) as Topic[];

export function bossRecipe(topic: Topic): Lessoned {
	const spec = BOSSES[topic];
	if (!spec) throw new Error(`no boss spec for ${topic}: its course writes its boss`);
	return {
		kind: 'boss',
		goal: spec.goal,
		layout: (rng, cast) => {
			const black = allowed(cast, 'black', spec.black);
			if (!black.length) return null;
			return {
				pieces: [
					...generals(),
					...spec.red.map((k) =>
						piece('red', k, rng.int(2) && crosses(k) ? BLACK_HALF : undefined),
					),
					...black.map((k) => piece('black', k, spec.blackArea)),
				],
			};
		},
		uses: spec.uses ?? spec.red,
		budget: 600_000,
	};
}
