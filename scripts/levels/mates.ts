import type { Topic } from '../../src/game/config/index.ts';
import type { Kind, Square } from '../../src/game/logic/xiangqi/index.ts';
import { BLACK_HALF, rect } from './board.ts';
import { type Draft, generals, type Layout, piece } from './recipe.ts';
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

/** Red's half: black invaders the home pieces can reach. */
const RED_HALF = rect(0, 8, 5, 9);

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
	};
}
