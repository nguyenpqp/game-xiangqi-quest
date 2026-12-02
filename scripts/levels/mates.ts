import type { Lesson, Topic } from '../../src/game/config/index.ts';
import { type Kind, type Square, square } from '../../src/game/logic/xiangqi/index.ts';
import { BLACK_HALF, type Placement, RED_HALF, rect } from './board.ts';
import { type Draft, generals, type Layout, near, piece } from './recipe.ts';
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
const SHAPES: Record<Extract<Lesson, `mate.${string}`>, Shape> = {
	'mate.ironBolt': (rng) => [
		piece('black', 'general', [rng.pick([sq(3, 0), sq(5, 0)])]),
		piece('red', 'general', rect(4, 4, 7, 9)),
		piece('red', 'chariot', UPPER),
	],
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
	'mate.smothered': () => [
		piece('black', 'general', [sq(4, 0)]),
		piece('black', 'advisor', [sq(3, 0)]),
		piece('black', 'advisor', [sq(5, 0)]),
		piece('red', 'cannon', rect(4, 4, 2, 7)),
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
	'mate.fishing': (rng) => [
		piece('red', 'horse', [rng.pick([sq(2, 2), sq(6, 2)])]),
		piece('red', 'chariot', UPPER),
	],
	'mate.soldier': () => [
		piece('red', 'soldier', rect(2, 6, 0, 2)),
		piece('red', 'soldier', rect(2, 6, 0, 3)),
	],
	'mate.cornerHorse': (rng) => [
		piece('red', 'horse', near(rng.pick([sq(3, 2), sq(5, 2)]), 2)),
		piece('red', 'chariot', UPPER),
	],
	'mate.bottomChariot': () => [piece('red', 'chariot', UPPER)],
};

/** The shape first, then the Generals it leaves out, a few black defenders and attackers, and one red helper. */
function shapeLayout(shape: Shape): (rng: Rng) => Layout {
	return (rng) => {
		const pieces = shape(rng);
		const has = (side: 'red' | 'black') =>
			pieces.some((p) => p.side === side && p.kind === 'general');
		if (!has('black')) pieces.push(piece('black', 'general'));
		if (!has('red')) pieces.push(piece('red', 'general'));
		for (let k = rng.int(3); k > 0; k--) pieces.push(piece('black', rng.pick(DEFENDERS)));
		pieces.push(piece('black', rng.pick(ATTACKERS), rect(0, 8, 4, 9)));
		for (let k = rng.int(2); k > 0; k--)
			pieces.push(piece('red', rng.pick(ATTACKERS), rect(1, 7, 0, 3)));
		return { pieces };
	};
}

/** A mate puzzle whose mate has the lesson's shape. */
export const shapedMate = (lesson: Extract<Lesson, `mate.${string}`>, moves: number): Draft => ({
	...mateRecipe(moves, moves),
	layout: shapeLayout(SHAPES[lesson]),
	lesson,
});

interface BossSpec {
	goal: 'captureAll' | 'mate';
	red: Kind[];
	black: Kind[];
	/** Where the black pieces stand; anywhere their kind may by default. */
	blackArea?: readonly Square[];
	/** Red kinds the solution must move; `red` by default. */
	uses?: Kind[];
	moves: readonly [number, number];
}

/**
 * Each chapter's boss. Before check is taught a boss chases black pieces down (a mate is a check), with the chapter's
 * piece in the solution; from the Check chapter on, a real endgame.
 */
const BOSSES: Record<Topic, BossSpec> = {
	chariot: { goal: 'captureAll', red: ['chariot'], black: ['soldier', 'soldier'], moves: [4, 6] },
	cannon: {
		goal: 'captureAll',
		red: ['cannon', 'chariot'],
		black: ['soldier', 'elephant'],
		moves: [4, 6],
	},
	horse: {
		goal: 'captureAll',
		red: ['horse', 'chariot'],
		black: ['soldier', 'advisor'],
		moves: [4, 6],
	},
	soldier: {
		goal: 'captureAll',
		red: ['soldier', 'soldier', 'chariot'],
		black: ['soldier', 'horse'],
		blackArea: BLACK_HALF,
		uses: ['soldier'],
		moves: [4, 6],
	},
	elephant: {
		goal: 'captureAll',
		red: ['elephant', 'chariot'],
		black: ['soldier', 'horse'],
		blackArea: RED_HALF,
		moves: [4, 6],
	},
	advisor: {
		goal: 'captureAll',
		red: ['advisor', 'chariot'],
		black: ['soldier', 'cannon'],
		blackArea: RED_HALF,
		moves: [4, 6],
	},
	general: {
		goal: 'captureAll',
		red: ['horse', 'chariot'],
		black: ['soldier', 'soldier'],
		blackArea: rect(2, 6, 6, 9),
		uses: ['general', 'chariot'],
		moves: [4, 6],
	},
	check: { goal: 'mate', red: ['chariot'], black: ['advisor', 'elephant'], moves: [4, 7] },
	mate1: { goal: 'mate', red: ['chariot', 'horse'], black: ['advisor', 'advisor'], moves: [5, 7] },
	mate23: {
		goal: 'mate',
		red: ['chariot', 'cannon'],
		black: ['advisor', 'advisor', 'elephant'],
		moves: [5, 8],
	},
};

export function bossRecipe(topic: Topic): Draft {
	const spec = BOSSES[topic];
	return {
		kind: 'boss',
		goal: spec.goal,
		layout: (rng) => ({
			pieces: [
				...generals(),
				...spec.red.map((k) => piece('red', k, rng.int(2) ? BLACK_HALF : undefined)),
				...spec.black.map((k) => piece('black', k, spec.blackArea)),
			],
		}),
		moves: spec.moves,
		uses: spec.uses ?? spec.red,
		budget: 600_000,
		lesson: 'boss',
	};
}
